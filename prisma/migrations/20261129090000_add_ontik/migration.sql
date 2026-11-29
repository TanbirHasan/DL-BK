-- CreateEnum
CREATE TYPE "OntChannel" AS ENUM ('discord', 'jira', 'meeting');

-- CreateEnum
CREATE TYPE "OntTaskStatus" AS ENUM ('open', 'doing', 'done');

-- CreateEnum
CREATE TYPE "OntSkillStatus" AS ENUM ('assigned', 'learning', 'shown', 'done');

-- CreateEnum
CREATE TYPE "OntRunKind" AS ENUM ('night', 'morning');

-- CreateTable
CREATE TABLE "ont_people" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "channel" "OntChannel",
    "notes" TEXT,
    "training_ideas" TEXT,

    CONSTRAINT "ont_people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_projects" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pm_name" TEXT,
    "status" TEXT,
    "jira_key" TEXT,
    "qa_hours" DOUBLE PRECISION,
    "summary" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ont_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_conversations" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "person_id" TEXT NOT NULL,
    "project_id" TEXT,
    "channel" "OntChannel" NOT NULL,
    "summary" TEXT NOT NULL,
    "instruction" TEXT,
    "next_step" TEXT,
    "open_question" TEXT,
    "source_ref" TEXT NOT NULL,

    CONSTRAINT "ont_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_documents" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "project_id" TEXT,
    "shared_by" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "note" TEXT,

    CONSTRAINT "ont_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_tasks" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "project_id" TEXT,
    "title" TEXT NOT NULL,
    "status" "OntTaskStatus" NOT NULL,
    "assigned_date" DATE NOT NULL,
    "due_date" DATE,
    "note" TEXT,

    CONSTRAINT "ont_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_skills" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "status" "OntSkillStatus" NOT NULL,
    "date" DATE NOT NULL,
    "note" TEXT,

    CONSTRAINT "ont_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_jira_tickets" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "project_id" TEXT,
    "assignee" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "url" TEXT NOT NULL,

    CONSTRAINT "ont_jira_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_daily_digest" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "kind" "OntRunKind" NOT NULL,
    "body_markdown" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ont_daily_digest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_process_steps" (
    "id" TEXT NOT NULL,
    "step_no" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "owner_role" TEXT NOT NULL,
    "input_docs" TEXT[],
    "template_name" TEXT,
    "drive_folder" TEXT,
    "checklist_ids" TEXT[],
    "notes" TEXT,

    CONSTRAINT "ont_process_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_ingest_log" (
    "id" TEXT NOT NULL,
    "run_at" TIMESTAMP(3) NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" "OntRunKind",
    "last_seen_discord" TEXT,
    "last_seen_jira" TEXT,
    "items_received" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "error" TEXT,

    CONSTRAINT "ont_ingest_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ont_people_name_key" ON "ont_people"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ont_projects_name_key" ON "ont_projects"("name");

-- CreateIndex
CREATE INDEX "ont_conversations_person_id_date_idx" ON "ont_conversations"("person_id", "date");

-- CreateIndex
CREATE INDEX "ont_conversations_project_id_date_idx" ON "ont_conversations"("project_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ont_conversations_date_person_id_source_ref_key" ON "ont_conversations"("date", "person_id", "source_ref");

-- CreateIndex
CREATE UNIQUE INDEX "ont_documents_url_key" ON "ont_documents"("url");

-- CreateIndex
CREATE INDEX "ont_documents_shared_by_date_idx" ON "ont_documents"("shared_by", "date");

-- CreateIndex
CREATE INDEX "ont_documents_project_id_date_idx" ON "ont_documents"("project_id", "date");

-- CreateIndex
CREATE INDEX "ont_tasks_project_id_assigned_date_idx" ON "ont_tasks"("project_id", "assigned_date");

-- CreateIndex
CREATE UNIQUE INDEX "ont_tasks_person_id_title_assigned_date_key" ON "ont_tasks"("person_id", "title", "assigned_date");

-- CreateIndex
CREATE UNIQUE INDEX "ont_skills_person_id_skill_key" ON "ont_skills"("person_id", "skill");

-- CreateIndex
CREATE UNIQUE INDEX "ont_jira_tickets_key_key" ON "ont_jira_tickets"("key");

-- CreateIndex
CREATE INDEX "ont_jira_tickets_project_id_updated_at_idx" ON "ont_jira_tickets"("project_id", "updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "ont_daily_digest_date_key" ON "ont_daily_digest"("date");

-- CreateIndex
CREATE UNIQUE INDEX "ont_process_steps_step_no_key" ON "ont_process_steps"("step_no");

-- CreateIndex
CREATE INDEX "ont_ingest_log_status_kind_run_at_idx" ON "ont_ingest_log"("status", "kind", "run_at");

-- CreateIndex
CREATE INDEX "ont_ingest_log_recorded_at_idx" ON "ont_ingest_log"("recorded_at");

-- AddForeignKey
ALTER TABLE "ont_conversations" ADD CONSTRAINT "ont_conversations_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "ont_people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_conversations" ADD CONSTRAINT "ont_conversations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ont_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_documents" ADD CONSTRAINT "ont_documents_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ont_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_documents" ADD CONSTRAINT "ont_documents_shared_by_fkey" FOREIGN KEY ("shared_by") REFERENCES "ont_people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_tasks" ADD CONSTRAINT "ont_tasks_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "ont_people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_tasks" ADD CONSTRAINT "ont_tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ont_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_skills" ADD CONSTRAINT "ont_skills_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "ont_people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_jira_tickets" ADD CONSTRAINT "ont_jira_tickets_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ont_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
