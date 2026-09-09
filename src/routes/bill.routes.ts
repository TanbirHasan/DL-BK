import { Router } from "express";
import * as billController from "../controllers/bill.controller.js";
import { protect } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validate.middleware.js";
import { createBillSchema, updateBillSchema, markPaidSchema } from "../validators/bill.validator.js";

const router = Router();

router.use(protect);

router.get("/", billController.getAll);
router.post("/", validate(createBillSchema), billController.create);
router.get("/payments", billController.getPayments);
router.get("/summary", billController.getSummary);
router.patch("/payments/:paymentId/pay", validate(markPaidSchema), billController.markPaid);
router.patch("/payments/:paymentId/unpay", billController.markUnpaid);
router.patch("/:id", validate(updateBillSchema), billController.update);
router.delete("/:id", billController.remove);

export default router;
