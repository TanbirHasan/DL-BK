import { Router } from "express";
import * as journalController from "../controllers/journal.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createJournalEntrySchema, updateJournalEntrySchema } from "../validators/journal.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createJournalEntrySchema), journalController.create);
router.get("/", journalController.getAll);
router.patch("/:id", validate(updateJournalEntrySchema), journalController.update);
router.delete("/:id", journalController.remove);

export default router;
