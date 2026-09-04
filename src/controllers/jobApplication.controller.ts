import type { NextFunction, Request, Response } from "express";
import * as jobApplicationService from "../services/jobApplication.service.js";
import type { JobApplicationStatus } from "../generated/prisma/enums.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const jobApplication = await jobApplicationService.create(req.user!.id, req.body);
    res.status(201).json(jobApplication);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.query.status as JobApplicationStatus | undefined;
    const jobApplications = await jobApplicationService.getAll(req.user!.id, status);
    res.status(200).json(jobApplications);
  } catch (err) {
    next(err);
  }
};

export const getSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await jobApplicationService.getSummary(req.user!.id);
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const jobApplication = await jobApplicationService.update(
      req.user!.id,
      req.params.id as string,
      req.body
    );
    res.status(200).json(jobApplication);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await jobApplicationService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
