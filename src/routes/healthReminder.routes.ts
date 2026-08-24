import { Router } from "express";
import * as healthReminderController from "../controllers/healthReminder.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  createHealthReminderSchema,
  updateHealthReminderSchema,
} from "../validators/healthReminder.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createHealthReminderSchema), healthReminderController.create);
router.get("/", healthReminderController.getAll);
router.patch("/:id", validate(updateHealthReminderSchema), healthReminderController.update);
router.delete("/:id", healthReminderController.remove);

export default router;
