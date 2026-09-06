import type { NextFunction, Request, Response } from "express";
import * as assistantService from "../services/assistant.service.js";
import { AppError } from "../utils/AppError.js";

export const query = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { question, year, month } = req.body;
    const result = await assistantService.answerQuestion(req.user!.id, { question, year, month });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

const sse = (res: Response, event: string, data: unknown) => {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
};

export const stream = async (req: Request, res: Response, next: NextFunction) => {
  const { question, year, month } = req.body;

  try {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // disable proxy buffering (nginx/Render)
    res.flushHeaders?.();

    await assistantService.streamAnswer(
      req.user!.id,
      { question, year, month },
      {
        onContext: (bundle) => sse(res, "context", bundle),
        onDelta: (text) => sse(res, "delta", { text }),
      },
    );

    sse(res, "done", {});
    res.end();
  } catch (err) {
    if (res.headersSent) {
      const message =
        err instanceof AppError ? err.message : "The AI service ran into a problem.";
      sse(res, "error", { message });
      res.end();
    } else {
      next(err);
    }
  }
};
