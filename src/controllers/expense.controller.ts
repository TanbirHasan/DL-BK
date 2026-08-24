import type { NextFunction, Request, Response } from "express";
import * as expenseService from "../services/expense.service.js";
import { AppError } from "../utils/AppError.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const expense = await expenseService.create(req.user!.id, req.body);
    res.status(201).json(expense);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year, categoryId } = req.query;
    const expenses = await expenseService.getAll(req.user!.id, {
      month: month ? Number(month) : undefined,
      year: year ? Number(year) : undefined,
      categoryId: typeof categoryId === "string" ? categoryId : undefined,
    });
    res.status(200).json(expenses);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const expense = await expenseService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(expense);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await expenseService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const getSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) {
      throw new AppError("month and year query params are required", 400);
    }
    const summary = await expenseService.getSummary(req.user!.id, Number(year), Number(month));
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
};
