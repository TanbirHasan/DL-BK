import type { NextFunction, Request, Response } from "express";
import * as agendaService from "../services/agenda.service.js";

const DEFAULT_DAYS = 30;
const MAX_DAYS = 90;

export const getAgenda = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = Number(req.query.days);
    const days =
      Number.isFinite(parsed) && parsed > 0 ? Math.min(Math.floor(parsed), MAX_DAYS) : DEFAULT_DAYS;

    const items = await agendaService.getAgenda(req.user!.id, days);
    const totalAmount = items.reduce((sum, item) => sum + (item.amount ?? 0), 0);

    res.status(200).json({
      days,
      count: items.length,
      overdueCount: items.filter((item) => item.overdue).length,
      totalAmount,
      items,
    });
  } catch (err) {
    next(err);
  }
};
