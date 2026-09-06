import { Router } from "express";
import * as insightsController from "../controllers/insights.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(protect);

router.get("/", insightsController.get);

export default router;
