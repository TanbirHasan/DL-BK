import { Router } from "express";
import * as assistantController from "../controllers/assistant.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { assistantLimiter } from "../middlewares/rateLimiter.middleware.js";
import { assistantQuerySchema } from "../validators/assistant.validator.js";

const router = Router();

router.use(protect);

router.post("/query", assistantLimiter, validate(assistantQuerySchema), assistantController.query);
router.post("/stream", assistantLimiter, validate(assistantQuerySchema), assistantController.stream);

export default router;
