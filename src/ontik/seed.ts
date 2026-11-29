import { readFile } from "node:fs/promises";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { entries } from "./validation.js";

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
  const steps = z.array(entries.process_steps).parse(JSON.parse(file));
  if (new Set(steps.map((step) => step.step_no)).size !== steps.length) {
    throw new Error("Each QA process step must have a unique step number.");
  }
  await prisma.$transaction(async (db) => {
    for (const person of people) {
      await db.ontPerson.upsert({ where: { name: person.name }, create: person, update: {} });
    }
    for (const name of projects) {
      await db.ontProject.upsert({ where: { name }, create: { name }, update: {} });
    }
    for (const step of steps) {
      await db.ontProcessStep.upsert({ where: { step_no: step.step_no }, create: step, update: step });
    }
  });
  console.log(`Seeded ${people.length} people, ${projects.length} projects and ${steps.length} process steps.`);
} finally {
  await prisma.$disconnect();
}
