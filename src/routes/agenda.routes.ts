import { Router } from "express";
import * as agendaController from "../controllers/agenda.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(protect);

router.get("/", agendaController.getAgenda);

export default router;
