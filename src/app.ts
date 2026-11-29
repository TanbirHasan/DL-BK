import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import "./types/express.js";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/error.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import categoryRoutes from "./routes/category.routes.js";
import itemRoutes from "./routes/item.routes.js";
import expenseRoutes from "./routes/expense.routes.js";
import recurringExpenseRoutes from "./routes/recurringExpense.routes.js";
import shoppingListRoutes from "./routes/shoppingList.routes.js";
import reminderRoutes from "./routes/reminder.routes.js";
import pushRoutes from "./routes/push.routes.js";
import debtRoutes from "./routes/debt.routes.js";
import journalRoutes from "./routes/journal.routes.js";
import healthReminderRoutes from "./routes/healthReminder.routes.js";
import documentRoutes from "./routes/document.routes.js";
import jobApplicationRoutes from "./routes/jobApplication.routes.js";
import assistantRoutes from "./routes/assistant.routes.js";
import incomeRoutes from "./routes/income.routes.js";
import insightsRoutes from "./routes/insights.routes.js";
import billRoutes from "./routes/bill.routes.js";
import agendaRoutes from "./routes/agenda.routes.js";
import jobLeadRoutes from "./routes/jobLead.routes.js";
import ontikRoutes from "./routes/ontik.routes.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  })
);
app.use("/api/ontik", ontikRoutes);
app.use(express.json());
app.use(cookieParser());

if (env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/income", incomeRoutes);
app.use("/api/insights", insightsRoutes);
app.use("/api/bills", billRoutes);
app.use("/api/agenda", agendaRoutes);
app.use("/api/job-leads", jobLeadRoutes);
app.use("/api/recurring-expenses", recurringExpenseRoutes);
app.use("/api/shopping-lists", shoppingListRoutes);
app.use("/api/reminders", reminderRoutes);
app.use("/api/push", pushRoutes);
app.use("/api/debts", debtRoutes);
app.use("/api/journal-entries", journalRoutes);
app.use("/api/health-reminders", healthReminderRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/job-applications", jobApplicationRoutes);
app.use("/api/assistant", assistantRoutes);

app.use(errorHandler);

export default app;
