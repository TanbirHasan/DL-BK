import type { NextFunction, Request, Response } from "express";
import * as reminderService from "../services/reminder.service.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reminder = await reminderService.create(req.user!.id, req.body);
    res.status(201).json(reminder);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeCompleted = req.query.includeCompleted === "true";
    const reminders = await reminderService.getAll(req.user!.id, includeCompleted);
    res.status(200).json(reminders);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reminder = await reminderService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(reminder);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await reminderService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
