import type { NextFunction, Request, Response } from "express";
import * as shoppingListService from "../services/shoppingList.service.js";

export const create = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const list = await shoppingListService.create(req.user!.id, req.body);
    res.status(201).json(list);
  } catch (err) {
    next(err);
  }
};

export const getAll = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lists = await shoppingListService.getAll(req.user!.id);
    res.status(200).json(lists);
  } catch (err) {
    next(err);
  }
};

export const update = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const list = await shoppingListService.update(req.user!.id, req.params.id as string, req.body);
    res.status(200).json(list);
  } catch (err) {
    next(err);
  }
};

export const remove = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await shoppingListService.remove(req.user!.id, req.params.id as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const addItem = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await shoppingListService.addItem(
      req.user!.id,
      req.params.id as string,
      req.body.itemId,
      req.body.quantity,
      req.body.price
    );
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
};

export const updateItemQuantity = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await shoppingListService.updateItemQuantity(
      req.user!.id,
      req.params.itemId as string,
      req.body
    );
    res.status(200).json(item);
  } catch (err) {
    next(err);
  }
};

export const updateItemPrice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await shoppingListService.updateItemPrice(
      req.user!.id,
      req.params.itemId as string,
      req.body
    );
    res.status(200).json(item);
  } catch (err) {
    next(err);
  }
};

export const removeItem = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await shoppingListService.removeItem(req.user!.id, req.params.itemId as string);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const checkItem = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await shoppingListService.checkItem(
      req.user!.id,
      req.params.itemId as string,
      req.body
    );
    res.status(200).json(item);
  } catch (err) {
    next(err);
  }
};

export const uncheckItem = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await shoppingListService.uncheckItem(req.user!.id, req.params.itemId as string);
    res.status(200).json(item);
  } catch (err) {
    next(err);
  }
};

export const completeList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await shoppingListService.completeList(
      req.user!.id,
      req.params.id as string,
      req.body
    );
    res.status(200).json(items);
  } catch (err) {
    next(err);
  }
};
