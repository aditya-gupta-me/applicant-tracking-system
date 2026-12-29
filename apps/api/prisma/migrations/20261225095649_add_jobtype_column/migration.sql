/*
  Warnings:

  - Added the required column `jobType` to the `candidate_experience` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "candidate_experience" ADD COLUMN     "jobType" "JobType" NOT NULL;
