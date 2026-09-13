import cron from "node-cron";
import { generateDueExpenses } from "../services/recurringExpense.service.js";

let isRunning = false;

const run = async () => {
  if (isRunning) return;
  isRunning = true;
  try {
    const count = await generateDueExpenses();
    if (count > 0) {
      console.log(`[recurring-expenses] generated ${count} expense(s)`);
    }
  } catch (err) {
    console.error("[recurring-expenses] job failed:", err);
  } finally {
    isRunning = false;
  }
};

export const registerRecurringExpensesJob = () => {
  // Free-tier hosting can sleep the process for hours, so the "5 0 * * *" tick
  // is easily missed entirely. Running once at startup means every wake-up
  // (a request coming in, a redeploy) catches up whatever was missed, on top
  // of the daily schedule for when the process does stay up.
  void run();
  cron.schedule("5 0 * * *", run);
};
