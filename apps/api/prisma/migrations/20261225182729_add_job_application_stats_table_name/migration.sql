/*
  Warnings:

  - You are about to drop the `JobApplicationStats` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "JobApplicationStats" DROP CONSTRAINT "JobApplicationStats_jobId_fkey";

-- DropTable
DROP TABLE "JobApplicationStats";

-- CreateTable
CREATE TABLE "job_applications_stats" (
    "id" TEXT NOT NULL,
    "totalApplications" INTEGER NOT NULL DEFAULT 0,
    "successfulResumeExtracted" INTEGER NOT NULL DEFAULT 0,
    "jobId" TEXT NOT NULL,

    CONSTRAINT "job_applications_stats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_applications_stats_jobId_key" ON "job_applications_stats"("jobId");

-- AddForeignKey
ALTER TABLE "job_applications_stats" ADD CONSTRAINT "job_applications_stats_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Check Constraints
ALTER TABLE "job_applications_stats" ADD CONSTRAINT chk_total_applications CHECK ("totalApplications" >= 0);
ALTER TABLE "job_applications_stats" ADD CONSTRAINT chk_successful_resume_extracted CHECK ("successfulResumeExtracted" >= 0);
