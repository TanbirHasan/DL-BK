import type { NextFunction, Request, Response } from "express";
import * as billService from "../services/bill.service.js";
import { AppError } from "../utils/AppError.js";

const resolvePeriod = (req: Request) => {
  const now = new Date();
  const month = req.query.month ? Number(req.query.month) : now.getUTCMonth() + 1;
  const year = req.query.year ? Number(req.query.year) : now.getUTCFullYear();
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year)) {
    throw new AppError("Invalid month or year", 400);
  }
  return { month, year };
};

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await billService.create(req.user!.id, req.body);
    res.status(201).json(bill);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bills = await billService.getAll(req.user!.id);
    res.status(200).json(bills);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bill = await billService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(bill);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await billService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const getPayments = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = resolvePeriod(req);
    const payments = await billService.getPayments(req.user!.id, year, month);
    res.status(200).json(payments);
  } catch (err) {
    next(err);
  }
};

export const getSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, year } = resolvePeriod(req);
    const summary = await billService.getSummary(req.user!.id, year, month);
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
};

export const markPaid = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payment = await billService.markPaid(req.user!.id, req.params.paymentId as string, req.body);
    res.status(200).json(payment);
  } catch (err) {
    next(err);
  }
};

export const markUnpaid = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payment = await billService.markUnpaid(req.user!.id, req.params.paymentId as string);
    res.status(200).json(payment);
  } catch (err) {
    next(err);
  }
};
