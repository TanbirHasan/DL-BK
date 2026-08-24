import type { NextFunction, Request, Response } from "express";
import * as recurringExpenseService from "../services/recurringExpense.service.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const recurringExpense = await recurringExpenseService.create(req.user!.id, req.body);
    res.status(201).json(recurringExpense);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const recurringExpenses = await recurringExpenseService.getAll(req.user!.id);
    res.status(200).json(recurringExpenses);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const recurringExpense = await recurringExpenseService.update(
      req.user!.id,
      req.params.id as string,
      req.body
    );
    res.status(200).json(recurringExpense);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await recurringExpenseService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
