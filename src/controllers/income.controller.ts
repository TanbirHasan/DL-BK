import type { NextFunction, Request, Response } from "express";
import * as incomeService from "../services/income.service.js";
import { AppError } from "../utils/AppError.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const income = await incomeService.create(req.user!.id, req.body);
    res.status(201).json(income);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = req.query;
    const incomes = await incomeService.getAll(req.user!.id, {
      month: month ? Number(month) : undefined,
      year: year ? Number(year) : undefined,
    });
    res.status(200).json(incomes);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const income = await incomeService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(income);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await incomeService.remove(req.user!.id, req.params.id as string);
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
    const summary = await incomeService.getSummary(req.user!.id, Number(year), Number(month));
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
};
