import cron from "node-cron";
import { notifyDueReminders } from "../services/reminder.service.js";

let isRunning = false;

export const registerReminderNotificationsJob = () => {
  // Every minute, so notifications fire close to their notify-before threshold.
  cron.schedule("* * * * *", async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      const count = await notifyDueReminders();
      if (count > 0) {
        console.log(`[reminder-notifications] notified ${count} reminder(s)`);
      }
    } catch (err) {
      console.error("[reminder-notifications] job failed:", err);
    } finally {
      isRunning = false;
    }
  });
};
