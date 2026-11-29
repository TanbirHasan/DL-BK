-- CreateEnum
CREATE TYPE "OntTaskKind" AS ENUM ('current', 'next', 'suggested');

-- CreateEnum
CREATE TYPE "OntQuestionStatus" AS ENUM ('open', 'answered');

-- AlterTable
ALTER TABLE "ont_projects" ADD COLUMN     "client_name" TEXT,
ADD COLUMN     "key_facts_json" JSONB,
ADD COLUMN     "open_questions_json" JSONB,
ADD COLUMN     "priority" TEXT,
ADD COLUMN     "purpose" TEXT,
ADD COLUMN     "risks_json" JSONB,
ADD COLUMN     "scope_in_json" JSONB,
ADD COLUMN     "scope_out_json" JSONB,
ADD COLUMN     "stage" TEXT,
ADD COLUMN     "tagline" TEXT,
ADD COLUMN     "tech_stack_json" JSONB,
ADD COLUMN     "timeline_json" JSONB,
ADD COLUMN     "users_json" JSONB;

-- AlterTable
ALTER TABLE "ont_tasks" ADD COLUMN     "completed_at" TIMESTAMP(3),
ADD COLUMN     "kind" "OntTaskKind" NOT NULL DEFAULT 'current';

-- CreateTable
CREATE TABLE "ont_questions" (
    "id" TEXT NOT NULL,
    "owner_user_id" TEXT NOT NULL,
    "person_id" TEXT,
    "project_id" TEXT,
    "question" TEXT NOT NULL,
    "status" "OntQuestionStatus" NOT NULL DEFAULT 'open',
    "answer" TEXT,
    "answered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ont_questions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ont_questions_status_created_at_idx" ON "ont_questions"("status", "created_at");

-- CreateIndex
CREATE INDEX "ont_questions_person_id_idx" ON "ont_questions"("person_id");

-- CreateIndex
CREATE INDEX "ont_questions_project_id_idx" ON "ont_questions"("project_id");

-- AddForeignKey
ALTER TABLE "ont_questions" ADD CONSTRAINT "ont_questions_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "ont_people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_questions" ADD CONSTRAINT "ont_questions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ont_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
