/*
  Warnings:

  - You are about to drop the column `skillId` on the `candidate_skill` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "candidate_skill" DROP CONSTRAINT "candidate_skill_skillId_fkey";

-- DropIndex
DROP INDEX "candidate_skill_candidateId_skillId_key";

-- DropIndex
DROP INDEX "candidate_skill_skillId_idx";

-- AlterTable
ALTER TABLE "candidate_skill" DROP COLUMN "skillId";
