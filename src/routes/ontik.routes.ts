import { createHash, timingSafeEqual } from "node:crypto";
import express, { Router } from "express";
import { ZodError } from "zod";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { env } from "../config/env.js";
import prisma from "../lib/prisma.js";
import { protect } from "../middlewares/auth.middleware.js";
import { AppError } from "../utils/AppError.js";
import { lockProcess, patchProcessDocument, patchProcessStep, saveProcessProgress } from "../ontik/process.js";
import { processProgress, stepCode } from "../ontik/process-validation.js";
import { countIngestItems, ingest, patchProject, patchQuestion, patchTask, saveEntry, state, validationMessage, workspace } from "../ontik/repository.js";
import type { EntryType } from "../ontik/repository.js";
import { entries, entryId, ingestSchema, trainingIdeas } from "../ontik/validation.js";

const json = express.json({ limit: "1mb", inflate: false });
const robots: RequestHandler = (_req, res, next) => {
  res.set({ "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store" });
  next();
};

const digest = (value: string) => createHash("sha256").update(value).digest();
const bearer: RequestHandler = (req, res, next) => {
  const token = /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") ?? "")?.[1];
  if (!token || !env.INGEST_TOKEN || !timingSafeEqual(digest(token), digest(env.INGEST_TOKEN))) {
    res.status(401).json({ message: "A valid ingest token is required." });
    return;
  }
  next();
};

const owner: RequestHandler = (req, res, next) => {
  if (!env.ONTIK_OWNER_USER_ID || req.user?.id !== env.ONTIK_OWNER_USER_ID) {
    res.status(403).json({ message: "Ontik is available to the workspace owner." });
    return;
  }
  next();
};

async function logFailure(message: string, context?: { kind: "night" | "morning"; run_at: Date }, items_received = 0) {
  await prisma.ontIngestLog.create({
    data: { run_at: context?.run_at ?? new Date(), kind: context?.kind, items_received, status: "failed", error: message },
  });
}

const ingestParseError: ErrorRequestHandler = async (error, _req, res, _next) => {
  const status = error.status === 413 ? 413 : error.status === 415 ? 415 : 400;
  const message = status === 413 ? "The ingest body exceeds 1 MB."
    : status === 415 ? "Send uncompressed JSON." : "The request body must be valid JSON.";
  await logFailure(message);
  res.status(status).json({ message });
};

const ingestHandler: RequestHandler = async (req, res) => {
  const parsed = ingestSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = validationMessage(parsed.error);
    await logFailure(message);
    res.status(400).json({ message });
    return;
  }
  try {
    const counts = await ingest(req.body, parsed.data);
    res.json({ status: "success", counts });
  } catch (error) {
    const message = error instanceof AppError ? error.message : "Ingest failed. No records were saved.";
    await logFailure(message, parsed.data, countIngestItems(parsed.data));
    res.status(error instanceof AppError ? error.statusCode : 500).json({ message });
  }
};

const ingestRouter = Router();
ingestRouter.post("/", bearer, json, ingestParseError, ingestHandler);
const router = Router();
router.use(robots);
router.use("/ingest", ingestRouter);
router.get("/state", bearer, async (_req, res) => {
  res.json(await state());
});

router.get("/workspace", protect, owner, async (_req, res) => {
  res.json(await workspace());
});
router.put("/workspace/training-ideas", protect, owner, json, async (req, res) => {
  const result = trainingIdeas.safeParse(req.body);
  if (!result.success) throw new AppError(validationMessage(result.error), 400);
  const person = await prisma.ontPerson.findUnique({ where: { name: "Nourin" } });
  if (!person) throw new AppError("Add Nourin to People first.", 404);
  await prisma.ontPerson.update({ where: { id: person.id }, data: { training_ideas: result.data.ideas } });
  res.json({ status: "success" });
});

const edit: RequestHandler = async (req, res) => {
  const type = req.params.type;
  if (typeof type !== "string" || !Object.hasOwn(entries, type)) throw new AppError("Entry type not found.", 404);
  const entryType = type as EntryType;
  const id = req.params.id === undefined ? undefined : entryId.safeParse(req.params.id);
  if (id && !id.success) throw new AppError("Entry not found.", 404);
  const validation = entries[entryType].safeParse(req.body);
  if (!validation.success) throw new AppError(validationMessage(validation.error), 400);
  try {
    const entry = await prisma.$transaction((db) => saveEntry(db, entryType, req.body, id?.data));
    res.status(id ? 200 : 201).json(entry);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      throw new AppError("Entry not found.", 404);
    }
    throw error;
  }
};
const patch = (
  save: (id: string, body: unknown) => Promise<unknown>,
  idSchema: { safeParse: (value: unknown) => { success: true; data: string } | { success: false } } = entryId,
): RequestHandler => async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError("Entry not found.", 404);
  try {
    res.json(await save(id.data, req.body));
  } catch (error) {
    if (error instanceof ZodError) throw new AppError(validationMessage(error), 400);
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      throw new AppError("Entry not found.", 404);
    }
    throw error;
  }
};
router.patch("/workspace/projects/:id", protect, owner, json, patch(patchProject));
router.patch("/workspace/tasks/:id", protect, owner, json, patch(patchTask));
router.patch("/workspace/questions/:id", protect, owner, json, patch(patchQuestion));
router.patch("/workspace/process/steps/:id", protect, owner, json, patch(patchProcessStep, stepCode));
router.patch("/workspace/process/documents/:id", protect, owner, json, async (req, res) => {
  if (typeof req.params.id !== "string") throw new AppError("Template not found.", 404);
  try {
    res.json(await patchProcessDocument(req.params.id, req.body));
  } catch (error) {
    if (error instanceof ZodError) throw new AppError(validationMessage(error), 400);
    throw error;
  }
});
router.put("/workspace/process/progress", protect, owner, json, async (req, res) => {
  const parsed = processProgress.safeParse(req.body);
  if (!parsed.success) throw new AppError(validationMessage(parsed.error), 400);
  res.json(await prisma.$transaction(async (db) => {
    await lockProcess(db);
    return saveProcessProgress(db, parsed.data);
  }));
});
router.post("/workspace/entries/:type", protect, owner, json, edit);
router.put("/workspace/entries/:type/:id", protect, owner, json, edit);

router.use((_req, res) => {
  res.status(404).json({ message: "Ontik endpoint not found." });
});

export default router;
