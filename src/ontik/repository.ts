import type { z } from "zod";
import prisma from "../lib/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { lockProcess, readProcess, saveProcessDefinition, saveProcessProgress } from "./process.js";
import { entries, projectPatch, questionPatch, taskPatch, type ingestSchema } from "./validation.js";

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

async function optionalPersonId(db: Prisma.TransactionClient, name: string | null | undefined) {
  return name == null ? name : personId(db, name);
}

// The validated JSON lists are plain JSON already; Prisma only needs them typed as input JSON.
type ProjectJsonField =
  | "users_json" | "scope_in_json" | "scope_out_json" | "tech_stack_json"
  | "timeline_json" | "risks_json" | "open_questions_json" | "key_facts_json";
type ProjectJson = Pick<Prisma.OntProjectUncheckedUpdateInput, ProjectJsonField>;
export function projectData<T extends Record<string, unknown>>(values: T) {
  return values as Omit<T, ProjectJsonField> & ProjectJson;
}

async function taskCompletion(db: Prisma.TransactionClient, id: string | undefined, status: string, given: Date | null | undefined) {
  if (status !== "done") return null;
  if (given) return given;
  const existing = id ? await db.ontTask.findUnique({ where: { id }, select: { completed_at: true } }) : null;
  return existing?.completed_at ?? new Date();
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
      const data = projectData(entries.projects.parse(input));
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
      const identity = { person_id, title: values.title, assigned_date: values.assigned_date };
      const existing = id ? { id } : await db.ontTask.findUnique({ where: { person_id_title_assigned_date: identity }, select: { id: true } });
      const completed_at = await taskCompletion(db, existing?.id, values.status, values.completed_at);
      const data = { ...values, completed_at, person_id, project_id: await projectId(db, project) };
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
    case "questions": {
      const { person, project, ...values } = entries.questions.parse(input);
      const person_id = await optionalPersonId(db, person);
      const project_id = await projectId(db, project);
      const status = values.status ?? (values.answer ? "answered" : "open");
      const answered_at = status === "answered" ? new Date() : null;
      const data = { ...values, status, person_id, project_id };
      if (id) return db.ontQuestion.update({ where: { id }, data: { ...data, answered_at } });
      // Questions have no natural key: the same text for the same person and project is the same question.
      const existing = await db.ontQuestion.findFirst({
        where: { question: values.question, person_id: person_id ?? null, project_id: project_id ?? null },
      });
      if (existing) {
        // Re-ingesting must never reopen or wipe an answer that was already written.
        return db.ontQuestion.update({ where: { id: existing.id }, data: existing.status === "answered" ? {} : { ...data, answered_at } });
      }
      return db.ontQuestion.create({ data: { ...data, answered_at, owner_user_id: env.ONTIK_OWNER_USER_ID ?? "owner" } });
    }
    case "digests": {
      const data = entries.digests.parse(input);
      return id ? db.ontDailyDigest.update({ where: { id }, data })
        : db.ontDailyDigest.upsert({ where: { date: data.date }, create: data, update: data });
    }
    case "process_steps": {
      const data = entries.process_steps.parse(input);
      return id ? db.ontProcessStep.update({ where: { id, AND: [{ framework_id: null }] }, data })
        : db.ontProcessStep.upsert({ where: { step_no: data.step_no }, create: data, update: data });
    }
  }
}

const ingestTypes = ["people", "projects", "conversations", "documents", "tasks", "skills", "questions", "jira_tickets"] as const;

export function countIngestItems(data: z.output<typeof ingestSchema>) {
  return ingestTypes.reduce((sum, type) => sum + (data[type]?.length ?? 0),
    Number(Boolean(data.digest)) + Number(Boolean(data.process_framework)) + (data.process_progress?.length ?? 0));
}

export async function ingest(raw: z.input<typeof ingestSchema>, data: z.output<typeof ingestSchema>) {
  return prisma.$transaction(async (db) => {
    // Serialize retries so two identical requests can both succeed.
    await lockProcess(db);
    const counts = {
      people: 0, projects: 0, conversations: 0, documents: 0, tasks: 0, skills: 0, questions: 0, jira_tickets: 0, digest: 0,
    };
    for (const type of ingestTypes) {
      for (const entry of raw[type] ?? []) {
        await saveEntry(db, type, entry);
        counts[type]++;
      }
    }
    const processCounts = {
      ...(data.process_framework && { process_framework: await saveProcessDefinition(db, data.process_framework) }),
      ...(data.process_progress && { process_progress: data.process_progress.length }),
    };
    for (const progress of data.process_progress ?? []) await saveProcessProgress(db, progress);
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
    return { ...counts, ...processCounts };
  }, { timeout: 30_000 });
}

const taskWhere: Prisma.OntTaskWhereInput = { status: { in: ["open", "doing"] } };

export async function state() {
  const cursorOrder = [{ run_at: "desc" }, { recorded_at: "desc" }] as const;
  return prisma.$transaction(async (db) => {
    const latest_ingest = await db.ontIngestLog.findFirst({ orderBy: [{ recorded_at: "desc" }, { id: "desc" }] });
    const discord = await db.ontIngestLog.findFirst({
      where: { status: "success", last_seen_discord: { not: null } }, orderBy: [...cursorOrder],
    });
    const jira = await db.ontIngestLog.findFirst({
      where: { status: "success", last_seen_jira: { not: null } }, orderBy: [...cursorOrder],
    });
    const open_tasks = await db.ontTask.findMany({
      where: taskWhere, include: { person: true, project: true }, orderBy: [{ due_date: "asc" }, { assigned_date: "desc" }],
    });
    const now = new Date();
    const conversations = await db.ontConversation.findMany({
      where: { date: { gte: new Date(now.getTime() - 7 * 86400 * 1000), lte: now } },
      include: { person: true, project: true }, orderBy: { date: "desc" },
    });
    const latest_digest = await db.ontDailyDigest.findFirst({ orderBy: { date: "desc" } });
    const projects = await db.ontProject.findMany({ orderBy: { updated_at: "desc" } });
    const open_questions = await db.ontQuestion.findMany({
      where: { status: "open" }, include: { person: true, project: true }, orderBy: { created_at: "desc" },
    });
    const process = await readProcess(db);
    return {
      latest_ingest, last_seen: { discord: discord?.last_seen_discord ?? null, jira: jira?.last_seen_jira ?? null },
      open_tasks, conversations, latest_digest, projects, open_questions, process,
    };
  }, { isolationLevel: "RepeatableRead" });
}

export async function workspace() {
  const [people, projects, conversations, documents, tasks, skills, jira_tickets, digests, process_steps, questions, latestNight, latestSuccess, process] =
    await Promise.all([
      prisma.ontPerson.findMany({ orderBy: { name: "asc" } }),
      prisma.ontProject.findMany({ orderBy: { updated_at: "desc" } }),
      prisma.ontConversation.findMany({ orderBy: { date: "desc" } }),
      prisma.ontDocument.findMany({ orderBy: { date: "desc" } }),
      prisma.ontTask.findMany({ orderBy: [{ due_date: "asc" }, { assigned_date: "desc" }] }),
      prisma.ontSkill.findMany({ orderBy: { date: "desc" } }),
      prisma.ontJiraTicket.findMany({ orderBy: { updated_at: "desc" } }),
      prisma.ontDailyDigest.findMany({ orderBy: { date: "desc" } }),
      prisma.ontProcessStep.findMany({ where: { framework_id: null }, orderBy: { step_no: "asc" } }),
      prisma.ontQuestion.findMany({ orderBy: { created_at: "desc" } }),
      prisma.ontIngestLog.findFirst({ where: { kind: "night", status: "success" }, orderBy: { run_at: "desc" }, select: { run_at: true } }),
      prisma.ontIngestLog.findFirst({ where: { status: "success" }, orderBy: { run_at: "desc" }, select: { run_at: true } }),
      prisma.$transaction(readProcess, { isolationLevel: "RepeatableRead" }),
    ]);
  return { people, projects, conversations, documents, tasks, skills, jira_tickets, digests, process_steps, questions, latestNight, latestSuccess, process };
}

// Partial updates: only the provided fields change, so a section editor cannot wipe the rest of a record.
export async function patchProject(id: string, input: unknown) {
  const data = projectData(projectPatch.parse(input));
  return prisma.ontProject.update({ where: { id }, data });
}

export async function patchTask(id: string, input: unknown) {
  const values = taskPatch.parse(input);
  return prisma.$transaction(async (db) => {
    const completed_at = values.status === undefined ? undefined : await taskCompletion(db, id, values.status, null);
    return db.ontTask.update({ where: { id }, data: { ...values, completed_at } });
  });
}

export async function patchQuestion(id: string, input: unknown) {
  const values = questionPatch.parse(input);
  const status = values.status ?? (values.answer ? "answered" : undefined);
  const answered_at = status === undefined ? undefined : status === "answered" ? new Date() : null;
  return prisma.ontQuestion.update({ where: { id }, data: { ...values, status, answered_at } });
}
