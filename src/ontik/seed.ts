import { readFile } from "node:fs/promises";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { entries } from "./validation.js";
import { lockProcess, saveProcessDefinition } from "./process.js";
import { processDefinition } from "./process-validation.js";

const people = [
  { name: "Sadiqul", role: "QA lead" },
  { name: "Nourin" },
  { name: "Priyanka", notes: "On leave" },
  { name: "Leon" },
  { name: "Tashin Parvez", role: "PM" },
  { name: "Mashrafi", role: "PM" },
];
const projects = ["XYPO", "Key Chat", "Monowara", "Dzyne Me", "Pitch Perfect", "Hire Sight"];

try {
  const file = await readFile(new URL("../../data/qa-process-flow.json", import.meta.url), "utf8");
  const source: unknown = JSON.parse(file.replace(/^\uFEFF/, ""));
  const legacy = Array.isArray(source) ? z.array(entries.process_steps).parse(source) : null;
  const framework = legacy ? null : processDefinition.parse(source);
  if (legacy && new Set(legacy.map((step) => step.step_no)).size !== legacy.length) {
    throw new Error("Each QA process step must have a unique step number.");
  }
  const counts = await prisma.$transaction(async (db) => {
    await lockProcess(db);
    for (const person of people) {
      await db.ontPerson.upsert({ where: { name: person.name }, create: person, update: {} });
    }
    for (const name of projects) {
      await db.ontProject.upsert({ where: { name }, create: { name }, update: {} });
    }
    for (const step of legacy ?? []) {
      await db.ontProcessStep.upsert({ where: { step_no: step.step_no }, create: step, update: {} });
    }
    return framework ? saveProcessDefinition(db, framework) : { steps: legacy!.length };
  }, { timeout: 60_000 });
  console.log(`Seeded ${people.length} people, ${projects.length} projects and QA framework:`, counts);
} finally {
  await prisma.$disconnect();
}
