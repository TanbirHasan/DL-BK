import { Router } from "express";
import * as jobApplicationController from "../controllers/jobApplication.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import {
  createJobApplicationSchema,
  updateJobApplicationSchema,
} from "../validators/jobApplication.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createJobApplicationSchema), jobApplicationController.create);
router.get("/", jobApplicationController.getAll);
router.get("/summary", jobApplicationController.getSummary);
router.patch("/:id", validate(updateJobApplicationSchema), jobApplicationController.update);
router.delete("/:id", jobApplicationController.remove);

export default router;
