-- AlterTable
ALTER TABLE "RecurringExpense" ADD COLUMN     "skipWeekends" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "weekendDays" INTEGER[] DEFAULT ARRAY[5, 6]::INTEGER[];
