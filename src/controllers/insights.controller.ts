import type { NextFunction, Request, Response } from "express";
import { getInsightsBundle } from "../services/insights.service.js";
import { AppError } from "../utils/AppError.js";

export const get = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) {
      throw new AppError("month and year query params are required", 400);
    }
    const bundle = await getInsightsBundle(req.user!.id, Number(year), Number(month));
    res.status(200).json(bundle);
  } catch (err) {
    next(err);
  }
};
