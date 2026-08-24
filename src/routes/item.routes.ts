import { Router } from "express";
import * as itemController from "../controllers/item.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createItemSchema, updateItemSchema } from "../validators/item.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createItemSchema), itemController.create);
router.get("/", itemController.getAll);
router.patch("/:id", validate(updateItemSchema), itemController.update);
router.delete("/:id", itemController.remove);

export default router;
