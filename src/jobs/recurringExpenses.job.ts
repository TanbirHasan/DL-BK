import cron from "node-cron";
import { generateDueExpenses } from "../services/recurringExpense.service.js";

let isRunning = false;

export const registerRecurringExpensesJob = () => {
  // Once daily, shortly after midnight.
  cron.schedule("5 0 * * *", async () => {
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
  });
};
