-- CreateEnum
CREATE TYPE "JobLeadStatus" AS ENUM ('NEW', 'PROMOTED', 'DISMISSED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "JobLead" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "isJobPost" BOOLEAN,
    "title" TEXT,
    "companyName" TEXT,
    "location" TEXT,
    "deadline" TIMESTAMP(3),
    "relevance" TEXT,
    "summary" TEXT,
    "processedAt" TIMESTAMP(3),
    "processingError" TEXT,
    "status" "JobLeadStatus" NOT NULL DEFAULT 'NEW',
    "promotedApplicationId" TEXT,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobLead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobLead_promotedApplicationId_key" ON "JobLead"("promotedApplicationId");

-- CreateIndex
CREATE INDEX "JobLead_userId_status_capturedAt_idx" ON "JobLead"("userId", "status", "capturedAt");

-- AddForeignKey
ALTER TABLE "JobLead" ADD CONSTRAINT "JobLead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobLead" ADD CONSTRAINT "JobLead_promotedApplicationId_fkey" FOREIGN KEY ("promotedApplicationId") REFERENCES "JobApplication"("id") ON DELETE SET NULL ON UPDATE CASCADE;
