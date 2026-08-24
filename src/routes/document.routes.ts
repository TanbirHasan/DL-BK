import { Router } from "express";
import * as documentController from "../controllers/document.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createDocumentSchema, updateDocumentSchema } from "../validators/document.validator.js";

const router = Router();

router.use(protect);

router.post("/", validate(createDocumentSchema), documentController.create);
router.get("/", documentController.getAll);
router.patch("/:id", validate(updateDocumentSchema), documentController.update);
router.delete("/:id", documentController.remove);

export default router;
