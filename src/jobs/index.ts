import { registerRecurringExpensesJob } from "./recurringExpenses.job.js";
import { registerReminderNotificationsJob } from "./reminderNotifications.job.js";

export const registerJobs = () => {
  registerRecurringExpensesJob();
  registerReminderNotificationsJob();
};
