import { registerRecurringExpensesJob } from "./recurringExpenses.job.js";
import { registerReminderNotificationsJob } from "./reminderNotifications.job.js";
import { registerBillsJob } from "./bills.job.js";

export const registerJobs = () => {
  registerRecurringExpensesJob();
  registerReminderNotificationsJob();
  registerBillsJob();
};
