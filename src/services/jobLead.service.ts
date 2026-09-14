import prisma from "../lib/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import type { CaptureJobLeadInput, PromoteJobLeadInput } from "../validators/jobLead.validator.js";
import type { JobLeadModel } from "../generated/prisma/models.js";
import type { JobLeadStatus } from "../generated/prisma/enums.js";

const GEMINI_TIMEOUT_MS = 15_000;
const STALE_AFTER_DAYS = 14;

const EXTRACTION_INSTRUCTION = `You extract structured data from a single raw post pasted from a Facebook job-hunting group. The text may be messy, include emojis, or not be a job post at all (someone selling something, asking a question, etc).

Respond with ONLY a JSON object, no markdown fences, matching exactly:
{
  "isJobPost": boolean,
  "title": string | null,
  "companyName": string | null,
  "location": string | null,
  "deadline": string | null,
  "relevance": "high" | "medium" | "low",
  "summary": string
}

Rules:
- isJobPost: false for anything that isn't an actual hiring/job post (sales, questions, discussion, promotions).
- title: the role/position being hired for, concise (e.g. "React Developer"), null if unclear.
- companyName: the hiring company, null if not mentioned.
- location: e.g. "Remote", "Dhaka, on-site", "Hybrid", null if not mentioned.
- deadline: an ISO 8601 date (YYYY-MM-DD) ONLY if an explicit application deadline or closing date is stated in the text; otherwise null. Never invent one.
- relevance: for a web/software developer job-seeker (frontend, backend, full-stack), how relevant this post is. "low" if it's a non-dev role or barely related.
- summary: one short sentence summarising the post.`;

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

interface ExtractedFields {
  isJobPost: boolean;
  title: string | null;
  companyName: string | null;
  location: string | null;
  deadline: Date | null;
  relevance: string | null;
  summary: string | null;
}

const RELEVANCE_VALUES = new Set(["high", "medium", "low"]);

/**
 * Calls Gemini to classify and extract structured fields from a raw pasted
 * post. Never throws for "the AI said something odd" — falls back to nulls so
 * a lead is always saved even when extraction is unreliable. Only throws for
 * hard failures (missing key, network/timeout, non-2xx), which the caller
 * catches and records as `processingError` rather than losing the capture.
 */
const extractJobLead = async (rawText: string): Promise<ExtractedFields> => {
  if (!env.GEMINI_API_KEY) {
    throw new AppError("AI is not configured on this server (missing GEMINI_API_KEY).", 503);
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: EXTRACTION_INSTRUCTION }] },
        contents: [{ role: "user", parts: [{ text: rawText }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 400,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new AppError("The AI timed out while analyzing this post.", 504);
    }
    throw new AppError("Could not reach the AI service.", 502);
  } finally {
    clearTimeout(timeout);
  }

  const data = (await res.json().catch(() => ({}))) as GeminiResponse;

  if (!res.ok) {
    const detail = data.error?.message ?? `HTTP ${res.status}`;
    throw new AppError(`AI service error: ${detail}`, 502);
  }
  if (data.promptFeedback?.blockReason) {
    throw new AppError("The AI declined to analyze this post.", 422);
  }

  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) {
    throw new AppError("The AI returned an empty response.", 502);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new AppError("The AI response could not be parsed.", 502);
  }

  const deadlineRaw = typeof parsed.deadline === "string" ? new Date(parsed.deadline) : null;
  const relevance =
    typeof parsed.relevance === "string" && RELEVANCE_VALUES.has(parsed.relevance)
      ? parsed.relevance
      : null;

  return {
    isJobPost: parsed.isJobPost === true,
    title: typeof parsed.title === "string" ? parsed.title.slice(0, 150) : null,
    companyName: typeof parsed.companyName === "string" ? parsed.companyName.slice(0, 150) : null,
    location: typeof parsed.location === "string" ? parsed.location.slice(0, 150) : null,
    deadline: deadlineRaw && !Number.isNaN(deadlineRaw.getTime()) ? deadlineRaw : null,
    relevance,
    summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 300) : null,
  };
};

const findOwned = async (userId: string, id: string) => {
  const lead = await prisma.jobLead.findUnique({ where: { id } });
  if (!lead || lead.userId !== userId) {
    throw new AppError("Job lead not found", 404);
  }
  return lead;
};

const processLead = async (lead: JobLeadModel): Promise<JobLeadModel> => {
  try {
    const extracted = await extractJobLead(lead.rawText);
    return prisma.jobLead.update({
      where: { id: lead.id },
      data: { ...extracted, processedAt: new Date(), processingError: null },
    });
  } catch (err) {
    const message = err instanceof AppError ? err.message : "AI extraction failed";
    return prisma.jobLead.update({
      where: { id: lead.id },
      data: { processingError: message, processedAt: new Date() },
    });
  }
};

export const capture = async (userId: string, input: CaptureJobLeadInput) => {
  const lead = await prisma.jobLead.create({
    data: { userId, rawText: input.rawText, sourceUrl: input.sourceUrl },
  });
  // Analyze inline so the capture page can show the result immediately; a raw,
  // unprocessed lead is still saved even if this throws internally (it doesn't
  // — processLead swallows AI failures into `processingError`).
  return processLead(lead);
};

export const getAll = async (userId: string, status?: JobLeadStatus) => {
  return prisma.jobLead.findMany({
    where: { userId, ...(status ? { status } : {}) },
    include: { promotedApplication: true },
    orderBy: { capturedAt: "desc" },
  });
};

export const getSummary = async (userId: string) => {
  const leads = await prisma.jobLead.findMany({ where: { userId }, select: { status: true } });
  const byStatus: Record<JobLeadStatus, number> = { NEW: 0, PROMOTED: 0, DISMISSED: 0, ARCHIVED: 0 };
  for (const lead of leads) byStatus[lead.status] += 1;
  return { total: leads.length, byStatus };
};

export const retry = async (userId: string, id: string) => {
  const lead = await findOwned(userId, id);
  return processLead(lead);
};

export const dismiss = async (userId: string, id: string) => {
  await findOwned(userId, id);
  return prisma.jobLead.update({ where: { id }, data: { status: "DISMISSED" } });
};

export const restore = async (userId: string, id: string) => {
  await findOwned(userId, id);
  return prisma.jobLead.update({ where: { id }, data: { status: "NEW" } });
};

export const remove = async (userId: string, id: string) => {
  await findOwned(userId, id);
  await prisma.jobLead.delete({ where: { id } });
};

export const promote = async (userId: string, id: string, input: PromoteJobLeadInput) => {
  const lead = await findOwned(userId, id);
  if (lead.status === "PROMOTED") {
    throw new AppError("This lead has already been promoted", 400);
  }

  return prisma.$transaction(async (tx) => {
    const application = await tx.jobApplication.create({
      data: {
        companyName: input.companyName,
        role: input.role,
        jobUrl: input.jobUrl,
        description: lead.rawText,
        status: "NOT_APPLIED",
        appliedDate: new Date(),
        deadline: input.deadline ?? lead.deadline,
        userId,
      },
    });

    const updated = await tx.jobLead.update({
      where: { id },
      data: { status: "PROMOTED", promotedApplicationId: application.id },
      include: { promotedApplication: true },
    });

    return updated;
  });
};

/**
 * Archives leads nobody has acted on so the inbox doesn't accumulate clutter.
 * Intended to be invoked by the scheduled job.
 */
export const archiveStaleLeads = async (): Promise<number> => {
  const cutoff = new Date(Date.now() - STALE_AFTER_DAYS * 86_400_000);
  const result = await prisma.jobLead.updateMany({
    where: { status: "NEW", capturedAt: { lt: cutoff } },
    data: { status: "ARCHIVED" },
  });
  return result.count;
};
