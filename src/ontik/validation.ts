import { z } from "zod";

const label = z.string().trim().min(1).max(200);
const summary = z.string().trim().min(1).max(4000);
const note = summary.nullish();
const channel = z.enum(["discord", "jira", "meeting"]);
const kind = z.enum(["night", "morning"]);
const timestamp = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const day = z.iso.date().transform((value) => new Date(value));
const date = z.union([timestamp, day]);
const credentialParameter = /^(?:access[_-]?token|auth(?:orization)?|api[_-]?key|password|secret|signature|sig|token|x-amz-(?:credential|security-token|signature))$/i;
const url = z.url({ protocol: /^https?$/, normalize: true }).max(2048)
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const link = new URL(value);
    return !link.username && !link.password && ![...link.searchParams.keys()].some((key) => credentialParameter.test(key));
  }, "Use a link without embedded credentials.");
const personProject = { person: label, project: label.nullish() };

// Never keep credentials that were pasted into free text (e.g. "password: abc123", "login: a / pw: b").
const secretText = /\b(pass(?:word|wd)?|pwd|pw|secret|api[_ -]?key|token)\b\s*[:=]\s*\S+/gi;
export const scrub = (value: string) => value.replace(secretText, (_m, key: string) => `${key}: [removed]`);
const text = (max: number) => z.string().trim().min(1).max(max).transform(scrub);
const short = text(300);
const long = text(4000);
const list = <T extends z.ZodType>(item: T, max = 100) => z.array(item).max(max);
const priority = z.enum(["low", "medium", "high"]);
const taskKind = z.enum(["current", "next", "suggested"]);
const questionStatus = z.enum(["open", "answered"]);
const projectDetail = {
  tagline: short.nullish(),
  purpose: long.nullish(),
  client_name: short.nullish(),
  stage: short.nullish(),
  priority: priority.nullish(),
  users_json: list(z.strictObject({ name: short, description: long.nullish(), platform: short.nullish() })).optional(),
  scope_in_json: list(z.union([
    short,
    z.strictObject({ module: short, items: list(short, 200) }),
  ]), 200).optional(),
  scope_out_json: list(short, 200).optional(),
  tech_stack_json: list(z.strictObject({ area: short, tools: short })).optional(),
  timeline_json: list(z.strictObject({ label: short, detail: long.nullish() })).optional(),
  risks_json: list(long).optional(),
  open_questions_json: list(z.strictObject({
    question: long, owner: short.nullish(), status: z.enum(["open", "answered"]).default("open"),
  })).optional(),
  key_facts_json: list(z.strictObject({ label: short, value: short })).optional(),
};

export const entries = {
  people: z.strictObject({ name: label, role: label.nullish(), channel: channel.nullish(), notes: note }),
  projects: z.strictObject({
    name: label, pm_name: label.nullish(), status: label.nullish(), jira_key: label.nullish(),
    qa_hours: z.number().finite().min(0).nullish(), summary: note, updated_at: timestamp.optional(),
    ...projectDetail,
  }),
  conversations: z.strictObject({
    ...personProject, date, channel, summary, instruction: note, next_step: note,
    open_question: note, source_ref: z.string().trim().min(1).max(2048)
      .refine((value) => !/^https?:\/\//i.test(value) || url.safeParse(value).success, "Use a valid source link without embedded credentials."),
  }),
  documents: z.strictObject({
    title: label, url, project: label.nullish(), shared_by: label, date, note,
  }),
  tasks: z.strictObject({
    ...personProject, title: label, status: z.enum(["open", "doing", "done"]),
    assigned_date: day, due_date: day.nullish(), note,
    kind: taskKind.optional(), completed_at: timestamp.nullish(),
  }).refine((task) => !task.due_date || task.due_date >= task.assigned_date, {
    path: ["due_date"], message: "Use a due date on or after the assigned date.",
  }),
  skills: z.strictObject({
    person: label, skill: label, status: z.enum(["assigned", "learning", "shown", "done"]), date: day, note,
  }),
  jira_tickets: z.strictObject({
    key: label, title: label, status: label, project: label.nullish(),
    assignee: label.nullish(), updated_at: timestamp, url,
  }),
  questions: z.strictObject({
    person: label.nullish(), project: label.nullish(), question: text(1000),
    status: questionStatus.optional(), answer: long.nullish(),
  }),
  digests: z.strictObject({ date: day, kind, body_markdown: z.string().trim().min(1).max(32000) }),
  process_steps: z.strictObject({
    step_no: z.number().int().positive().max(999), title: label, owner_role: z.enum(["PM", "QA lead", "QA engineer"]),
    input_docs: z.array(label).max(30), template_name: label.nullish(), drive_folder: note,
    checklist_ids: z.array(z.string().regex(/^QA-\d+$/)).max(50), notes: note,
  }),
};

export const ingestSchema = z.strictObject({
  kind,
  run_at: timestamp,
  last_seen: z.strictObject({
    discord: z.string().trim().min(1).max(250).optional(),
    jira: z.string().trim().min(1).max(250).optional(),
  }).optional(),
  people: z.array(entries.people).max(1000).optional(),
  projects: z.array(entries.projects).max(1000).optional(),
  conversations: z.array(entries.conversations).max(1000).optional(),
  documents: z.array(entries.documents).max(1000).optional(),
  tasks: z.array(entries.tasks).max(1000).optional(),
  skills: z.array(entries.skills).max(1000).optional(),
  questions: z.array(entries.questions).max(1000).optional(),
  jira_tickets: z.array(entries.jira_tickets).max(1000).optional(),
  digest: entries.digests.omit({ kind: true }).optional(),
});

export const trainingIdeas = z.strictObject({ ideas: z.string().trim().max(4000) });
export const entryId = z.uuid();

// Partial updates used by the section editors and quick actions in the UI.
export const projectPatch = z.strictObject({
  ...Object.fromEntries(Object.entries(entries.projects.shape).filter(([key]) => key !== "name" && key !== "updated_at")),
} as Omit<typeof entries.projects.shape, "name" | "updated_at">).partial();
export const taskPatch = z.strictObject({
  status: z.enum(["open", "doing", "done"]).optional(), kind: taskKind.optional(), note,
  title: label.optional(), due_date: day.nullish(),
});
export const questionPatch = z.strictObject({
  status: questionStatus.optional(), answer: long.nullish(), question: text(1000).optional(),
});
