/*
  Warnings:

  - Added the required column `candidateId` to the `candidate_project` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "candidate_project" ADD COLUMN     "candidateId" TEXT NOT NULL;

-- AddForeignKey
ALTER TABLE "candidate_project" ADD CONSTRAINT "candidate_project_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
