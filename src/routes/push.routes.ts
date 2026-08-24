import { Router } from "express";
import * as pushController from "../controllers/push.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { subscribeSchema, unsubscribeSchema } from "../validators/push.validator.js";

const router = Router();

router.get("/public-key", pushController.getPublicKey);
router.post("/subscribe", protect, validate(subscribeSchema), pushController.subscribe);
router.post("/unsubscribe", protect, validate(unsubscribeSchema), pushController.unsubscribe);

export default router;
