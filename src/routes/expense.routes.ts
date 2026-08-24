import { Router } from "express";
import * as expenseController from "../controllers/expense.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createExpenseSchema, updateExpenseSchema } from "../validators/expense.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createExpenseSchema), expenseController.create);
router.get("/", expenseController.getAll);
router.get("/summary", expenseController.getSummary);
router.patch("/:id", validate(updateExpenseSchema), expenseController.update);
router.delete("/:id", expenseController.remove);

export default router;
