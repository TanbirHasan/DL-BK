import { Router } from "express";
import * as shoppingListController from "../controllers/shoppingList.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  createShoppingListSchema,
  updateShoppingListSchema,
  addItemSchema,
  checkItemSchema,
  completeListSchema,
  updateItemQuantitySchema,
  updateItemPriceSchema,
} from "../validators/shoppingList.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createShoppingListSchema), shoppingListController.create);
router.get("/", shoppingListController.getAll);
router.patch("/:id", validate(updateShoppingListSchema), shoppingListController.update);
router.delete("/:id", shoppingListController.remove);
router.post("/:id/complete", validate(completeListSchema), shoppingListController.completeList);

router.post("/:id/items", validate(addItemSchema), shoppingListController.addItem);
router.delete("/items/:itemId", shoppingListController.removeItem);
router.post("/items/:itemId/check", validate(checkItemSchema), shoppingListController.checkItem);
router.post("/items/:itemId/uncheck", shoppingListController.uncheckItem);
router.patch(
  "/items/:itemId/quantity",
  validate(updateItemQuantitySchema),
  shoppingListController.updateItemQuantity
);
router.patch(
  "/items/:itemId/price",
  validate(updateItemPriceSchema),
  shoppingListController.updateItemPrice
);

export default router;
