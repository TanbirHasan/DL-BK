-- CreateEnum
CREATE TYPE "JobApplicationMethod" AS ENUM ('EMAIL', 'FORM');

-- AlterTable
ALTER TABLE "JobApplication" ADD COLUMN     "applicationMethod" "JobApplicationMethod";
