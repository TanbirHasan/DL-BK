import cron from "node-cron";
import { runBillsJob } from "../services/bill.service.js";

let isRunning = false;

const run = async () => {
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
};

export const registerBillsJob = () => {
  // Free-tier hosting can sleep the process for hours, so the "10 0 * * *" tick
  // is easily missed entirely. Running once at startup means every wake-up
  // catches up whatever was missed, on top of the daily schedule.
  void run();
  cron.schedule("10 0 * * *", run);
};
