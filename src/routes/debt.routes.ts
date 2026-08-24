import { Router } from "express";
import * as debtController from "../controllers/debt.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createDebtSchema, updateDebtSchema } from "../validators/debt.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createDebtSchema), debtController.create);
router.get("/", debtController.getAll);
router.get("/summary", debtController.getSummary);
router.patch("/:id", validate(updateDebtSchema), debtController.update);
router.delete("/:id", debtController.remove);

export default router;
