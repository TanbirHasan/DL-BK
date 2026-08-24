import { Router } from "express";
import * as reminderController from "../controllers/reminder.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createReminderSchema, updateReminderSchema } from "../validators/reminder.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createReminderSchema), reminderController.create);
router.get("/", reminderController.getAll);
router.patch("/:id", validate(updateReminderSchema), reminderController.update);
router.delete("/:id", reminderController.remove);

export default router;
