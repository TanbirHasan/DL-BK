import type { z } from "zod";
import prisma from "../lib/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../utils/AppError.js";
import { entries, type ingestSchema } from "./validation.js";

export type EntryType = keyof typeof entries;

export function validationMessage(error: z.ZodError) {
  return error.issues.slice(0, 5).map(({ path, message, code }) => {
    // Avoid persisting arbitrary input keys or values in the ingest log.
    if (code === "unrecognized_keys") return "The request contains unexpected fields.";
    return path.length ? `${path.join(".")}: ${message}` : message;
  }).join(" ");
}

async function personId(db: Prisma.TransactionClient, name: string) {
  const person = await db.ontPerson.findUnique({ where: { name }, select: { id: true } });
  if (!person) throw new AppError("Add referenced people before linking entries to them.", 422);
  return person.id;
}

async function projectId(db: Prisma.TransactionClient, name: string | null | undefined) {
  if (name == null) return name;
  const project = await db.ontProject.findUnique({ where: { name }, select: { id: true } });
  if (!project) throw new AppError("Add referenced projects before linking entries to them.", 422);
  return project.id;
}

export async function saveEntry(db: Prisma.TransactionClient, type: EntryType, input: unknown, id?: string) {
  switch (type) {
    case "people": {
      const data = entries.people.parse(input);
      return id ? db.ontPerson.update({ where: { id }, data })
        : db.ontPerson.upsert({ where: { name: data.name }, create: data, update: data });
    }
    case "projects": {
      const data = entries.projects.parse(input);
      return id ? db.ontProject.update({ where: { id }, data })
        : db.ontProject.upsert({ where: { name: data.name }, create: data, update: data });
    }
    case "conversations": {
      const { person, project, ...values } = entries.conversations.parse(input);
      const person_id = await personId(db, person);
      const project_id = await projectId(db, project);
      const data = { ...values, person_id, project_id };
      const identity = { date: values.date, person_id, source_ref: values.source_ref };
      return id ? db.ontConversation.update({ where: { id }, data })
        : db.ontConversation.upsert({ where: { date_person_id_source_ref: identity }, create: data, update: data });
    }
    case "documents": {
      const { shared_by, project, ...values } = entries.documents.parse(input);
      const data = { ...values, shared_by: await personId(db, shared_by), project_id: await projectId(db, project) };
      return id ? db.ontDocument.update({ where: { id }, data })
        : db.ontDocument.upsert({ where: { url: data.url }, create: data, update: data });
    }
    case "tasks": {
      const { person, project, ...values } = entries.tasks.parse(input);
      const person_id = await personId(db, person);
      const data = { ...values, person_id, project_id: await projectId(db, project) };
      const identity = { person_id, title: data.title, assigned_date: data.assigned_date };
      return id ? db.ontTask.update({ where: { id }, data })
        : db.ontTask.upsert({ where: { person_id_title_assigned_date: identity }, create: data, update: data });
    }
    case "skills": {
      const { person, ...values } = entries.skills.parse(input);
      const person_id = await personId(db, person);
      const data = { ...values, person_id };
      const identity = { person_id, skill: data.skill };
      return id ? db.ontSkill.update({ where: { id }, data })
        : db.ontSkill.upsert({ where: { person_id_skill: identity }, create: data, update: data });
    }
    case "jira_tickets": {
      const { project, ...values } = entries.jira_tickets.parse(input);
      const data = { ...values, project_id: await projectId(db, project) };
      return id ? db.ontJiraTicket.update({ where: { id }, data })
        : db.ontJiraTicket.upsert({ where: { key: data.key }, create: data, update: data });
    }
    case "digests": {
      const data = entries.digests.parse(input);
      return id ? db.ontDailyDigest.update({ where: { id }, data })
        : db.ontDailyDigest.upsert({ where: { date: data.date }, create: data, update: data });
    }
    case "process_steps": {
      const data = entries.process_steps.parse(input);
      return id ? db.ontProcessStep.update({ where: { id }, data })
        : db.ontProcessStep.upsert({ where: { step_no: data.step_no }, create: data, update: data });
    }
  }
}

const ingestTypes = ["people", "projects", "conversations", "documents", "tasks", "skills", "jira_tickets"] as const;

export function countIngestItems(data: z.output<typeof ingestSchema>) {
  return ingestTypes.reduce((sum, type) => sum + (data[type]?.length ?? 0), data.digest ? 1 : 0);
}

export async function ingest(raw: z.input<typeof ingestSchema>, data: z.output<typeof ingestSchema>) {
  return prisma.$transaction(async (db) => {
    // Serialize retries so two identical requests can both succeed.
    await db.$executeRaw`SELECT pg_advisory_xact_lock(524380219)`;
    const counts = {
      people: 0, projects: 0, conversations: 0, documents: 0, tasks: 0, skills: 0, jira_tickets: 0, digest: 0,
    };
    for (const type of ingestTypes) {
      for (const entry of raw[type] ?? []) {
        await saveEntry(db, type, entry);
        counts[type]++;
      }
    }
    if (raw.digest) {
      const existing = await db.ontDailyDigest.findUnique({ where: { date: data.digest!.date } });
      // The night brief takes precedence over a morning brief for the same day.
      if (existing?.kind !== "night" || data.kind === "night") {
        await saveEntry(db, "digests", { ...raw.digest, kind: data.kind });
        counts.digest++;
      }
    }
    await db.ontIngestLog.create({
      data: {
        run_at: data.run_at, kind: data.kind, last_seen_discord: data.last_seen?.discord,
        last_seen_jira: data.last_seen?.jira, items_received: countIngestItems(data), status: "success",
      },
    });
    return counts;
  }, { timeout: 30_000 });
}

const taskWhere: Prisma.OntTaskWhereInput = { status: { in: ["open", "doing"] } };

export async function state() {
  const cursorOrder = [{ run_at: "desc" }, { recorded_at: "desc" }] as const;
  return prisma.$transaction(async (db) => {
    const [latest_ingest, discord, jira, open_tasks, conversations, latest_digest] = await Promise.all([
      db.ontIngestLog.findFirst({ orderBy: [{ recorded_at: "desc" }, { id: "desc" }] }),
      db.ontIngestLog.findFirst({ where: { status: "success", last_seen_discord: { not: null } }, orderBy: [...cursorOrder] }),
      db.ontIngestLog.findFirst({ where: { status: "success", last_seen_jira: { not: null } }, orderBy: [...cursorOrder] }),
      db.ontTask.findMany({ where: taskWhere, include: { person: true, project: true }, orderBy: [{ due_date: "asc" }, { assigned_date: "desc" }] }),
      db.ontConversation.findMany({
        where: { date: { gte: new Date(Date.now() - 7 * 86400 * 1000), lte: new Date() } },
        include: { person: true, project: true }, orderBy: { date: "desc" },
      }),
      db.ontDailyDigest.findFirst({ orderBy: { date: "desc" } }),
    ]);
    return {
      latest_ingest, last_seen: { discord: discord?.last_seen_discord ?? null, jira: jira?.last_seen_jira ?? null },
      open_tasks, conversations, latest_digest,
    };
  }, { isolationLevel: "RepeatableRead" });
}

export async function workspace() {
  const [people, projects, conversations, documents, tasks, skills, jira_tickets, digests, process_steps, latestNight, latestSuccess] =
    await Promise.all([
      prisma.ontPerson.findMany({ orderBy: { name: "asc" } }),
      prisma.ontProject.findMany({ orderBy: { updated_at: "desc" } }),
      prisma.ontConversation.findMany({ orderBy: { date: "desc" } }),
      prisma.ontDocument.findMany({ orderBy: { date: "desc" } }),
      prisma.ontTask.findMany({ orderBy: [{ due_date: "asc" }, { assigned_date: "desc" }] }),
      prisma.ontSkill.findMany({ orderBy: { date: "desc" } }),
      prisma.ontJiraTicket.findMany({ orderBy: { updated_at: "desc" } }),
      prisma.ontDailyDigest.findMany({ orderBy: { date: "desc" } }),
      prisma.ontProcessStep.findMany({ orderBy: { step_no: "asc" } }),
      prisma.ontIngestLog.findFirst({ where: { kind: "night", status: "success" }, orderBy: { run_at: "desc" }, select: { run_at: true } }),
      prisma.ontIngestLog.findFirst({ where: { status: "success" }, orderBy: { run_at: "desc" }, select: { run_at: true } }),
    ]);
  return { people, projects, conversations, documents, tasks, skills, jira_tickets, digests, process_steps, latestNight, latestSuccess };
}
