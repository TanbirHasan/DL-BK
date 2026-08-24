import { Router } from "express";
import * as recurringExpenseController from "../controllers/recurringExpense.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  createRecurringExpenseSchema,
  updateRecurringExpenseSchema,
} from "../validators/recurringExpense.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createRecurringExpenseSchema), recurringExpenseController.create);
router.get("/", recurringExpenseController.getAll);
router.patch("/:id", validate(updateRecurringExpenseSchema), recurringExpenseController.update);
router.delete("/:id", recurringExpenseController.remove);

export default router;
