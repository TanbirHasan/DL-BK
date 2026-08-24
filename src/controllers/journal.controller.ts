import type { NextFunction, Request, Response } from "express";
import * as journalService from "../services/journal.service.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const entry = await journalService.create(req.user!.id, req.body);
    res.status(201).json(entry);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const year = req.query.year ? Number(req.query.year) : undefined;
    const month = req.query.month ? Number(req.query.month) : undefined;
    const entries = await journalService.getAll(req.user!.id, { year, month });
    res.status(200).json(entries);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const entry = await journalService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(entry);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await journalService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
