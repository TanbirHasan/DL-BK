import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError.js";

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }

  if (typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002") {
    const target = (err as { meta?: { target?: unknown } }).meta?.target;
    const isJournalDate = Array.isArray(target) && target.includes("entryDate");
    res.status(409).json({
      message: isJournalDate
        ? "A journal entry already exists for this date. Edit it or choose another date."
        : "A record with these details already exists.",
    });
    return;
  }

  console.error(err);
  res.status(500).json({ message: "Internal server error" });
};
