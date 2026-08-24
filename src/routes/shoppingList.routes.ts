import { Router } from "express";
import * as shoppingListController from "../controllers/shoppingList.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  createShoppingListSchema,
  updateShoppingListSchema,
  addItemSchema,
  updateItemSchema,
} from "../validators/shoppingList.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createShoppingListSchema), shoppingListController.create);
router.get("/", shoppingListController.getAll);
router.patch("/:id", validate(updateShoppingListSchema), shoppingListController.update);
router.delete("/:id", shoppingListController.remove);

router.post("/:id/items", validate(addItemSchema), shoppingListController.addItem);
router.patch("/items/:itemId", validate(updateItemSchema), shoppingListController.updateItem);
router.delete("/items/:itemId", shoppingListController.removeItem);

export default router;
