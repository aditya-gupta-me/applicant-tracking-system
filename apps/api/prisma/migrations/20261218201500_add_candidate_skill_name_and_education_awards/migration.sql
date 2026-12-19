-- AlterTable
ALTER TABLE "candidate_education" ADD COLUMN     "awardsAndAchievement" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "candidate_skill" ADD COLUMN     "skillName" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "candidate_skill_candidateId_idx" ON "candidate_skill"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_skill_candidateId_skillName_key" ON "candidate_skill"("candidateId", "skillName");
