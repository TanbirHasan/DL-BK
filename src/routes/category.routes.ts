import { Router } from "express";
import * as categoryController from "../controllers/category.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createCategorySchema, updateCategorySchema } from "../validators/category.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createCategorySchema), categoryController.create);
router.get("/", categoryController.getAll);
router.patch("/:id", validate(updateCategorySchema), categoryController.update);
router.delete("/:id", categoryController.remove);

export default router;
