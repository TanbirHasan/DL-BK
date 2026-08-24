import type { NextFunction, Request, Response } from "express";
import * as pushService from "../services/push.service.js";
import { env } from "../config/env.js";

export const getPublicKey = (req: Request, res: Response) => {
  res.status(200).json({ publicKey: env.VAPID_PUBLIC_KEY });
};

export const subscribe = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await pushService.subscribe(req.user!.id, req.body);
    res.status(201).json({ message: "Subscribed" });
  } catch (err) {
    next(err);
  }
};

export const unsubscribe = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await pushService.unsubscribe(req.user!.id, req.body.endpoint);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
