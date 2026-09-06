import type { NextFunction, Request, Response } from "express";
import * as assistantService from "../services/assistant.service.js";

export const query = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { question, year, month } = req.body;
    const result = await assistantService.answerQuestion(req.user!.id, { question, year, month });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};
