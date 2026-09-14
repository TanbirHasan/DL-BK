import cron from "node-cron";
import { archiveStaleLeads } from "../services/jobLead.service.js";

let isRunning = false;

const run = async () => {
  if (isRunning) return;
  isRunning = true;
  try {
    const count = await archiveStaleLeads();
    if (count > 0) {
      console.log(`[job-leads] archived ${count} stale lead(s)`);
    }
  } catch (err) {
    console.error("[job-leads] job failed:", err);
  } finally {
    isRunning = false;
  }
};

export const registerJobLeadsJob = () => {
  // Once daily, plus once at startup (see recurringExpenses.job.ts for why:
  // free-tier hosting sleeps the process, so a wake-up should self-heal too).
  void run();
  cron.schedule("15 0 * * *", run);
};
