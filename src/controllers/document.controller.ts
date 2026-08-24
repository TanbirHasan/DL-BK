import type { NextFunction, Request, Response } from "express";
import * as documentService from "../services/document.service.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const document = await documentService.create(req.user!.id, req.body);
    res.status(201).json(document);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const documents = await documentService.getAll(req.user!.id, {
      expiringOnly: req.query.expiringOnly === "true",
    });
    res.status(200).json(documents);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const document = await documentService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(document);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await documentService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
