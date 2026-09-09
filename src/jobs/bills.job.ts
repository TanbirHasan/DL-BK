import cron from "node-cron";
import { runBillsJob } from "../services/bill.service.js";

let isRunning = false;

export const registerBillsJob = () => {
  // Once daily, shortly after midnight — generates the month's bill payments,
  // rolls past-due ones to OVERDUE, and sends reminder pushes.
  cron.schedule("10 0 * * *", async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      const { generated, notified } = await runBillsJob();
      if (generated > 0 || notified > 0) {
        console.log(`[bills] generated ${generated} payment(s), notified ${notified}`);
      }
    } catch (err) {
      console.error("[bills] job failed:", err);
    } finally {
      isRunning = false;
    }
  });
};
