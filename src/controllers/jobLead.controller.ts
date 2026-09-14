import type { NextFunction, Request, Response } from "express";
import * as jobLeadService from "../services/jobLead.service.js";
import type { JobLeadStatus } from "../generated/prisma/enums.js";

export const capture = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lead = await jobLeadService.capture(req.user!.id, req.body);
    res.status(201).json(lead);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.query.status as JobLeadStatus | undefined;
    const leads = await jobLeadService.getAll(req.user!.id, status);
    res.status(200).json(leads);
  } catch (err) {
    next(err);
  }
};

export const getSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await jobLeadService.getSummary(req.user!.id);
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
};

export const retry = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lead = await jobLeadService.retry(req.user!.id, req.params.id as string);
    res.status(200).json(lead);
  } catch (err) {
    next(err);
  }
};

export const dismiss = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lead = await jobLeadService.dismiss(req.user!.id, req.params.id as string);
    res.status(200).json(lead);
  } catch (err) {
    next(err);
  }
};

export const restore = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lead = await jobLeadService.restore(req.user!.id, req.params.id as string);
    res.status(200).json(lead);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await jobLeadService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const promote = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lead = await jobLeadService.promote(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(lead);
  } catch (err) {
    next(err);
  }
};
