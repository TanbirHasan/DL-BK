import type { NextFunction, Request, Response } from "express";
import * as debtService from "../services/debt.service.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const debt = await debtService.create(req.user!.id, req.body);
    res.status(201).json(debt);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { settled, direction } = req.query;
    const debts = await debtService.getAll(req.user!.id, {
      isSettled: settled === "true" ? true : settled === "false" ? false : undefined,
      direction: direction === "LENT" || direction === "BORROWED" ? direction : undefined,
    });
    res.status(200).json(debts);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const debt = await debtService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(debt);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await debtService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const getSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await debtService.getSummary(req.user!.id);
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
};
