import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { getInsightsBundle, type InsightsBundle } from "./insights.service.js";

const GEMINI_TIMEOUT_MS = 20_000;

const SYSTEM_INSTRUCTION = `You are a personal finance assistant embedded in an expense-tracking app.
You answer the user's questions about their spending using ONLY the numbers in the DATA block.

Rules:
- Never invent or estimate figures that are not in DATA. If DATA doesn't contain the answer, say so plainly.
- Do not do multi-step arithmetic yourself beyond what DATA already provides (totals, per-category totals, month-over-month change, average, and the 6-month trend are all pre-computed).
- All amounts are in Bangladeshi Taka. Write them with the ৳ symbol, e.g. ৳1,250.
- Be concise: 1-4 sentences, or a short bullet list. No preamble like "Based on the data".
- "This month" means the month named in DATA.thisMonth. Expense notes/descriptions are not available to you, so you cannot answer about specific shops or items.`;

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

const callGemini = async (prompt: string): Promise<string> => {
  if (!env.GEMINI_API_KEY) {
    throw new AppError("The AI assistant is not configured on this server.", 503);
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 800 },
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new AppError("The AI assistant timed out. Please try again.", 504);
    }
    throw new AppError("Could not reach the AI service.", 502);
  } finally {
    clearTimeout(timeout);
  }

  const data = (await res.json().catch(() => ({}))) as GeminiResponse;

  if (!res.ok) {
    const detail = data.error?.message ?? `HTTP ${res.status}`;
    // Surface auth/quota problems clearly; keep other provider errors generic.
    if (res.status === 401 || res.status === 403) {
      throw new AppError("The AI service rejected the API key. Check GEMINI_API_KEY.", 502);
    }
    if (res.status === 429) {
      throw new AppError("The AI service is rate-limited right now. Try again shortly.", 429);
    }
    throw new AppError(`AI service error: ${detail}`, 502);
  }

  if (data.promptFeedback?.blockReason) {
    throw new AppError("The AI declined to answer that question.", 422);
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new AppError("The AI returned an empty answer. Please try rephrasing.", 502);
  }

  return text;
};

const buildPrompt = (bundle: InsightsBundle, question: string) =>
  `DATA:\n${JSON.stringify(bundle, null, 2)}\n\nQUESTION: ${question}`;

export const answerQuestion = async (
  userId: string,
  input: { question: string; year: number; month: number },
) => {
  const bundle = await getInsightsBundle(userId, input.year, input.month);
  const answer = await callGemini(buildPrompt(bundle, input.question));
  return { answer, context: bundle };
};
