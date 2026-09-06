import { Router } from "express";
import * as incomeController from "../controllers/income.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createIncomeSchema, updateIncomeSchema } from "../validators/income.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createIncomeSchema), incomeController.create);
router.get("/", incomeController.getAll);
router.get("/summary", incomeController.getSummary);
router.patch("/:id", validate(updateIncomeSchema), incomeController.update);
router.delete("/:id", incomeController.remove);

export default router;
