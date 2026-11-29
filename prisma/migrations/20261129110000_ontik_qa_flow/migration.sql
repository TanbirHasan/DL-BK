-- CreateEnum
CREATE TYPE "OntProcessStatus" AS ENUM ('not_started', 'in_progress', 'done', 'blocked', 'n_a');

-- AlterTable
ALTER TABLE "ont_process_steps" ADD COLUMN     "action" TEXT,
ADD COLUMN     "deliverable" TEXT,
ADD COLUMN     "editor_fields" JSONB,
ADD COLUMN     "framework_id" TEXT,
ADD COLUMN     "phase" TEXT;

-- CreateTable
CREATE TABLE "ont_process_framework" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "drive_example_folder" TEXT NOT NULL,
    "phases" TEXT[],
    "step_ids" TEXT[],
    "document_files" TEXT[],
    "folder_paths" TEXT[],
    "milestone_count" INTEGER NOT NULL,

    CONSTRAINT "ont_process_framework_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ont_process_milestones" (
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "qa" TEXT NOT NULL,
    "delivery" TEXT NOT NULL,
    "steps" TEXT[],

    CONSTRAINT "ont_process_milestones_pkey" PRIMARY KEY ("position")
);

-- CreateTable
CREATE TABLE "ont_process_documents" (
    "file" TEXT NOT NULL,
    "folder_path" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "refs" TEXT[],
    "framework_ref" TEXT NOT NULL,
    "based_on" TEXT NOT NULL,
    "restricted" BOOLEAN NOT NULL DEFAULT false,
    "default_usage" TEXT[],
    "editor_usage" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" TEXT,

    CONSTRAINT "ont_process_documents_pkey" PRIMARY KEY ("file")
);

-- CreateTable
CREATE TABLE "ont_drive_folders" (
    "path" TEXT NOT NULL,
    "parent_path" TEXT,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "when" TEXT NOT NULL,
    "holds" TEXT NOT NULL,

    CONSTRAINT "ont_drive_folders_pkey" PRIMARY KEY ("path")
);

-- CreateTable
CREATE TABLE "ont_process_progress" (
    "project_id" TEXT NOT NULL,
    "step_id" TEXT NOT NULL,
    "status" "OntProcessStatus" NOT NULL DEFAULT 'not_started',
    "owner_person_id" TEXT,
    "note" TEXT,
    "delivery_link" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ont_process_progress_pkey" PRIMARY KEY ("project_id","step_id")
);

-- CreateIndex
CREATE INDEX "ont_process_progress_step_id_idx" ON "ont_process_progress"("step_id");

-- CreateIndex
CREATE UNIQUE INDEX "ont_process_steps_framework_id_key" ON "ont_process_steps"("framework_id");

-- AddForeignKey
ALTER TABLE "ont_process_progress" ADD CONSTRAINT "ont_process_progress_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "ont_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_process_progress" ADD CONSTRAINT "ont_process_progress_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "ont_process_steps"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ont_process_progress" ADD CONSTRAINT "ont_process_progress_owner_person_id_fkey" FOREIGN KEY ("owner_person_id") REFERENCES "ont_people"("id") ON DELETE SET NULL ON UPDATE CASCADE;
