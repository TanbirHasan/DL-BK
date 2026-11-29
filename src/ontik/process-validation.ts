import { z } from "zod";
import { safeLink, scrub } from "./validation-common.js";

const clean = (max: number) => z.string().trim().min(1).max(max).transform(scrub);
const short = clean(300);
const detail = clean(4000);
export const stepCode = z.string().regex(/^QA-(?:0[1-9]|[1-9][0-9])$/, "Use a QA step ID such as QA-14.");
const fileName = clean(240);
const milestone = z.strictObject({
  name: short, qa: detail, delivery: detail, steps: z.array(stepCode).min(1).max(99),
});
const step = z.strictObject({
  id: stepCode, phase: short, action: detail, deliverable: detail, owner: short,
  docs: z.array(fileName).max(50),
});
const document = z.strictObject({
  folder_path: clean(500), file: fileName, kind: short, purpose: detail,
  refs: z.array(z.union([stepCode, z.literal("ALL")])).max(100),
  framework_ref: short, based_on: short,
});
const folder = z.strictObject({
  name: short, level: z.number().int().min(0).max(20), when: z.enum(["Core", "In scope", "As needed"]), holds: detail,
});

export const processDefinition = z.strictObject({
  version: short, source_note: detail.optional(), drive_example_folder: safeLink,
  phases: z.array(short).min(1).max(100),
  milestones: z.array(milestone).min(1).max(99),
  steps: z.array(step).min(1).max(99),
  documents: z.array(document).max(200),
  drive_tree: z.array(folder).min(1).max(200),
}).superRefine((definition, ctx) => {
  const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  const steps = new Set(definition.steps.map(({ id }) => id));
  const files = new Set(definition.documents.map(({ file }) => file));
  const phases = new Set(definition.phases);
  const assigned = definition.milestones.flatMap(({ steps }) => steps);
  if (steps.size !== definition.steps.length) issue("steps", "Step IDs must be unique.");
  if (files.size !== definition.documents.length) issue("documents", "File names must be unique.");
  if (assigned.length !== steps.size || new Set(assigned).size !== steps.size || assigned.some((id) => !steps.has(id))) {
    issue("milestones", "Assign every step to exactly one milestone.");
  }
  if (definition.steps.some((item) => !phases.has(item.phase) || item.docs.some((file) => !files.has(file)))) {
    issue("steps", "Use phases and template files listed in the framework.");
  }
  if (definition.documents.some((item) => item.refs.some((id) => id !== "ALL" && !steps.has(id)))) {
    issue("documents", "Use step references listed in the framework.");
  }
  let previousLevel = -1;
  const ancestors: string[] = [];
  const paths = new Set<string>();
  for (const [index, row] of definition.drive_tree.entries()) {
    if ((index > 0 && row.level === 0) || row.level > previousLevel + 1) {
      issue("drive_tree", "Start at level 0 and nest each folder under a parent.");
      break;
    }
    const name = row.name.replace(/\/+$/, "");
    if (!name || name.includes("/")) {
      issue("drive_tree", "Use a single folder name per row.");
      break;
    }
    ancestors.length = row.level;
    ancestors.push(name);
    const path = ancestors.join(" / ");
    if (paths.has(path)) issue("drive_tree", "Each folder path must be unique.");
    paths.add(path);
    previousLevel = row.level;
  }
});

export const processProgress = z.strictObject({
  project: short, step_id: stepCode,
  status: z.enum(["not_started", "in_progress", "done", "blocked", "n_a"]),
  owner_person: short.nullish(), note: detail.nullish(), delivery_link: safeLink.nullish(),
});

export const processStepPatch = z.strictObject({
  phase: short.optional(), action: detail.optional(), owner: short.optional(),
  deliverable: detail.optional(), note: detail.nullish(),
});

export const processDocumentPatch = z.strictObject({
  usage: z.array(detail).min(3).max(5).optional(), note: detail.nullish(),
});

export type ProcessDefinition = z.output<typeof processDefinition>;
export type ProcessProgressInput = z.output<typeof processProgress>;
