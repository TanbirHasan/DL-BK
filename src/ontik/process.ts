import { readFile } from "node:fs/promises";
import type { Prisma } from "../generated/prisma/client.js";
import prisma from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import { processDocumentPatch, processStepPatch } from "./process-validation.js";
import type { ProcessDefinition, ProcessProgressInput } from "./process-validation.js";

const frameworkId = "default";
const editorFields = processStepPatch.omit({ note: true });
const guide = JSON.parse(await readFile(new URL("../../data/qa-process-guide.json", import.meta.url), "utf8")) as {
  sprint_loop: { label: string; step_id: string }[];
  gates: { label: string; step_id: string }[];
  roles: { name: string; aliases: string[]; responsibilities: string[] }[];
  rules: { title: string; body: string }[];
};

export async function lockProcess(db: Prisma.TransactionClient) {
  await db.$executeRaw`SELECT pg_advisory_xact_lock(524380219)`;
}

function suggestedUsage(document: ProcessDefinition["documents"][number], restricted: boolean) {
  if (restricted) return [
    "Keep the document in its restricted project folder.",
    "Record the approved vault location and the process for requesting access.",
    "Check that only authorized project members can open the document.",
  ];
  const capture = document.kind.includes("xlsx")
    ? "Fill in the relevant rows as you work. Record the result and link any supporting evidence."
    : "Write the outcome and any decisions, owners or follow-up actions in the relevant sections.";
  const refs = document.refs.filter((id) => id !== "ALL");
  return [
    `Copy the template into its project folder. Use it to capture ${document.purpose.charAt(0).toLowerCase() + document.purpose.slice(1).replace(/[.!?]$/, "")}.`,
    capture,
    refs.length
      ? `When the record is ready, link it from ${refs.join(", ")} and share it with the step owner.`
      : "Review the completed file with the owner and link the approved version from the project’s QA records.",
  ];
}

export async function saveProcessDefinition(db: Prisma.TransactionClient, definition: ProcessDefinition) {
  const folders: string[] = [];
  const ancestors: string[] = [];
  for (const [position, { name, level, when, holds }] of definition.drive_tree.entries()) {
    ancestors.length = level;
    const parent_path = level > 0 ? ancestors.join(" / ") : null;
    const segment = name.replace(/\/+$/, "");
    ancestors.push(segment);
    const path = ancestors.join(" / ");
    const data = { path, parent_path, name: segment, position, level, when, holds };
    await db.ontDriveFolder.upsert({ where: { path }, create: data, update: data });
    folders.push(path);
  }

  for (const [index, milestone] of definition.milestones.entries()) {
    const position = index + 1;
    await db.ontProcessMilestone.upsert({ where: { position }, create: { position, ...milestone }, update: milestone });
  }
  for (const document of definition.documents) {
    const restricted = /credentials/i.test(document.file);
    const data = { ...document, restricted, default_usage: suggestedUsage(document, restricted) };
    await db.ontProcessDocument.upsert({ where: { file: data.file }, create: data, update: data });
  }
  for (const step of definition.steps) {
    const framework_id = step.id;
    const data = {
      title: step.phase, phase: step.phase, action: step.action, deliverable: step.deliverable,
      owner_role: step.owner, input_docs: step.docs, checklist_ids: [framework_id],
    };
    // Framework rows use a separate number range from the existing hand-written rows.
    const step_no = 1000 + Number(framework_id.slice(3));
    await db.ontProcessStep.upsert({ where: { framework_id }, create: { ...data, framework_id, step_no }, update: data });
  }
  const metadata = {
    version: definition.version, drive_example_folder: definition.drive_example_folder,
    phases: definition.phases, milestone_count: definition.milestones.length,
    step_ids: definition.steps.map(({ id }) => id),
    document_files: definition.documents.map(({ file }) => file), folder_paths: folders,
  };
  await db.ontProcessFramework.upsert({ where: { id: frameworkId }, create: { id: frameworkId, ...metadata }, update: metadata });
  return {
    milestones: metadata.milestone_count, steps: metadata.step_ids.length,
    documents: metadata.document_files.length, folders: metadata.folder_paths.length,
  };
}

export async function saveProcessProgress(db: Prisma.TransactionClient, input: ProcessProgressInput) {
  const { project, step_id, owner_person, ...fields } = input;
  const projectRecord = await db.ontProject.findUnique({ where: { name: project }, select: { id: true } });
  if (!projectRecord) throw new AppError("Choose an existing project.", 422);
  const framework = await db.ontProcessFramework.findUnique({ where: { id: frameworkId }, select: { step_ids: true } });
  const step = await db.ontProcessStep.findUnique({ where: { framework_id: step_id }, select: { id: true } });
  if (!step || !framework?.step_ids.includes(step_id)) throw new AppError("Choose a step from the current QA framework.", 422);
  const person = owner_person ? await db.ontPerson.findUnique({ where: { name: owner_person }, select: { id: true } }) : null;
  if (owner_person && !person) throw new AppError("Choose an existing person as the step owner.", 422);

  const identity = { project_id: projectRecord.id, step_id: step.id };
  const values = { ...fields, owner_person_id: owner_person == null ? owner_person : person?.id };
  const row = await db.ontProcessProgress.upsert({
    where: { project_id_step_id: identity }, create: { ...identity, ...values }, update: values,
  });
  return { ...row, step_id };
}

const stepSelect = {
  framework_id: true, phase: true, action: true, deliverable: true, owner_role: true,
  input_docs: true, notes: true, editor_fields: true,
} satisfies Prisma.OntProcessStepSelect;

function stepView(step: Prisma.OntProcessStepGetPayload<{ select: typeof stepSelect }>) {
  const overrides = editorFields.parse(step.editor_fields ?? {});
  return {
    id: step.framework_id!, phase: overrides.phase ?? step.phase!, action: overrides.action ?? step.action!,
    deliverable: overrides.deliverable ?? step.deliverable!, owner: overrides.owner ?? step.owner_role,
    docs: step.input_docs, note: step.notes,
  };
}

export async function readProcess(db: Prisma.TransactionClient) {
  const framework = await db.ontProcessFramework.findUnique({ where: { id: frameworkId } });
  if (!framework) return null;
  const steps = await db.ontProcessStep.findMany({
    where: { framework_id: { in: framework.step_ids } }, select: stepSelect, orderBy: { framework_id: "asc" },
  });
  const milestones = await db.ontProcessMilestone.findMany({
    where: { position: { lte: framework.milestone_count } }, orderBy: { position: "asc" },
  });
  const documents = await db.ontProcessDocument.findMany({
    where: { file: { in: framework.document_files } }, orderBy: [{ folder_path: "asc" }, { file: "asc" }],
  });
  const drive_tree = await db.ontDriveFolder.findMany({
    where: { path: { in: framework.folder_paths } }, orderBy: { position: "asc" },
  });
  const progress = await db.ontProcessProgress.findMany({
    where: { step: { framework_id: { in: framework.step_ids } } },
    include: { step: { select: { framework_id: true } }, owner: { select: { name: true } }, project: { select: { name: true } } },
    orderBy: [{ project_id: "asc" }, { step: { framework_id: "asc" } }],
  });
  return {
    version: framework.version, drive_example_folder: framework.drive_example_folder, phases: framework.phases,
    steps: steps.map(stepView), milestones, drive_tree, guide,
    documents: documents.map(({ editor_usage, default_usage, ...document }) => ({
      ...document, usage: editor_usage.length ? editor_usage : default_usage, usage_edited: editor_usage.length > 0,
    })),
    progress: progress.map(({ step, owner, project, ...row }) => ({
      ...row, step_id: step.framework_id!, owner_person: owner?.name ?? null, project: project.name,
    })),
  };
}

export async function patchProcessStep(code: string, input: unknown) {
  const { note, ...changes } = processStepPatch.parse(input);
  return prisma.$transaction(async (db) => {
    await lockProcess(db);
    const framework = await db.ontProcessFramework.findUnique({ where: { id: frameworkId } });
    const step = await db.ontProcessStep.findUnique({ where: { framework_id: code }, select: stepSelect });
    if (!step || !framework?.step_ids.includes(code)) throw new AppError("QA step not found.", 404);
    if (changes.phase && !framework.phases.includes(changes.phase)) throw new AppError("Choose a phase from the framework.", 400);
    const editor_fields = { ...editorFields.parse(step.editor_fields ?? {}), ...changes };
    return stepView(await db.ontProcessStep.update({
      where: { framework_id: code }, data: { editor_fields, notes: note }, select: stepSelect,
    }));
  });
}

export async function patchProcessDocument(file: string, input: unknown) {
  const { usage, note } = processDocumentPatch.parse(input);
  return prisma.$transaction(async (db) => {
    await lockProcess(db);
    const framework = await db.ontProcessFramework.findUnique({ where: { id: frameworkId } });
    if (!framework?.document_files.includes(file)) throw new AppError("Template not found.", 404);
    const document = await db.ontProcessDocument.findUnique({ where: { file } });
    if (!document) throw new AppError("Template not found.", 404);
    if (document.restricted) throw new AppError("Restricted templates are read-only.", 403);
    return db.ontProcessDocument.update({ where: { file }, data: { editor_usage: usage, note } });
  });
}
