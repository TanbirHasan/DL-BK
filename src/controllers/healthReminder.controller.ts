import type { NextFunction, Request, Response } from "express";
import * as healthReminderService from "../services/healthReminder.service.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reminder = await healthReminderService.create(req.user!.id, req.body);
    res.status(201).json(reminder);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const includeCompleted = req.query.includeCompleted === "true";
    const reminders = await healthReminderService.getAll(req.user!.id, includeCompleted);
    res.status(200).json(reminders);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const reminder = await healthReminderService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(reminder);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await healthReminderService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
