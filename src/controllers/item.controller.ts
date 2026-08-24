import type { NextFunction, Request, Response } from "express";
import * as itemService from "../services/item.service.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await itemService.create(req.user!.id, req.body);
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { categoryId } = req.query;
    const items = await itemService.getAll(
      req.user!.id,
      typeof categoryId === "string" ? categoryId : undefined
    );
    res.status(200).json(items);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await itemService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(item);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await itemService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
