import { Router } from "express";
import * as jobLeadController from "../controllers/jobLead.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { captureJobLeadSchema, promoteJobLeadSchema } from "../validators/jobLead.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(captureJobLeadSchema), jobLeadController.capture);
router.get("/", jobLeadController.getAll);
router.get("/summary", jobLeadController.getSummary);
router.post("/:id/retry", jobLeadController.retry);
router.patch("/:id/dismiss", jobLeadController.dismiss);
router.patch("/:id/restore", jobLeadController.restore);
router.post("/:id/promote", validate(promoteJobLeadSchema), jobLeadController.promote);
router.delete("/:id", jobLeadController.remove);

export default router;
