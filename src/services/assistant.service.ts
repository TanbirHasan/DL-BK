import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { getInsightsBundle, type InsightsBundle } from "./insights.service.js";

const GEMINI_TIMEOUT_MS = 20_000;

const SYSTEM_INSTRUCTION = `You are a personal finance assistant embedded in an expense-tracking app.
You answer the user's questions about their spending using ONLY the numbers in the DATA block.

DATA covers both spending and income:
- thisMonth.total / prevMonth.total = EXPENSE totals. thisMonth.income = INCOME total.
- thisMonth.net = income - expenses (positive means money saved). thisMonth.savingsRatePercent = share of income kept (null if there was no income).
- trend[] has total (expense), income and net per month; averageMonthlyTotal / averageMonthlyIncome / averageMonthlyNet summarise the last 6 months.

Rules:
- Never invent or estimate figures that are not in DATA. If DATA doesn't contain the answer, say so plainly.
- Do not do multi-step arithmetic yourself beyond what DATA already provides (all totals, per-category and per-source breakdowns, month-over-month change, net, savings rate, averages and the 6-month trend are pre-computed).
- All amounts are in Bangladeshi Taka. Write them with the ৳ symbol, e.g. ৳1,250.
- Be concise: 1-4 sentences, or a short bullet list. No preamble like "Based on the data".
- "This month" means the month named in DATA.thisMonth. Expense and income notes/descriptions are not available to you, so you cannot answer about specific shops or items.`;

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

const assertConfigured = () => {
  if (!env.GEMINI_API_KEY) {
    throw new AppError("The AI assistant is not configured on this server.", 503);
  }
};

/**
 * Streams the answer token-by-token. `onContext` fires once with the aggregate
 * bundle before any text; `onDelta` fires for each chunk of answer text.
 * Throws AppError before the first callback if setup fails.
 */
export const streamAnswer = async (
  userId: string,
  input: { question: string; year: number; month: number },
  callbacks: {
    onContext: (bundle: InsightsBundle) => void;
    onDelta: (text: string) => void;
  },
) => {
  assertConfigured();
  const bundle = await getInsightsBundle(userId, input.year, input.month);
  callbacks.onContext(bundle);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:streamGenerateContent?alt=sse`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY as string,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: "user", parts: [{ text: buildPrompt(bundle, input.question) }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 800 },
      }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === "AbortError") {
      throw new AppError("The AI assistant timed out. Please try again.", 504);
    }
    throw new AppError("Could not reach the AI service.", 502);
  }

  if (!res.ok || !res.body) {
    clearTimeout(timeout);
    const body = (await res.json().catch(() => ({}))) as GeminiResponse;
    const detail = body.error?.message ?? `HTTP ${res.status}`;
    if (res.status === 401 || res.status === 403) {
      throw new AppError("The AI service rejected the API key. Check GEMINI_API_KEY.", 502);
    }
    if (res.status === 429) {
      throw new AppError("The AI service is rate-limited right now. Try again shortly.", 429);
    }
    throw new AppError(`AI service error: ${detail}`, 502);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let emitted = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;

        let parsed: GeminiResponse;
        try {
          parsed = JSON.parse(payload) as GeminiResponse;
        } catch {
          continue;
        }
        if (parsed.promptFeedback?.blockReason) {
          throw new AppError("The AI declined to answer that question.", 422);
        }
        const piece = parsed.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("");
        if (piece) {
          emitted += piece;
          callbacks.onDelta(piece);
        }
      }
    }
  } finally {
    clearTimeout(timeout);
  }

  if (!emitted.trim()) {
    throw new AppError("The AI returned an empty answer. Please try rephrasing.", 502);
  }
};
