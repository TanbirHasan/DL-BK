import cron from "node-cron";
import { notifyDueReminders } from "../services/reminder.service.js";

let isRunning = false;

const run = async () => {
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
};

export const registerReminderNotificationsJob = () => {
  // Every minute, so notifications fire close to their notify-before threshold.
  // Also run once at startup: free-tier hosting can sleep for hours, so a wake-up
  // (a request coming in) should immediately catch up anything missed instead of
  // waiting for the next minute tick.
  void run();
  cron.schedule("* * * * *", run);
};
