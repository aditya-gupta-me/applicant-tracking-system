-- CreateTable
CREATE TABLE "JobApplicationStats" (
    "id" TEXT NOT NULL,
    "totalApplications" INTEGER NOT NULL DEFAULT 0,
    "successfulResumeExtracted" INTEGER NOT NULL DEFAULT 0,
    "jobId" TEXT NOT NULL,

    CONSTRAINT "JobApplicationStats_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobApplicationStats_jobId_key" ON "JobApplicationStats"("jobId");

-- AddForeignKey
ALTER TABLE "JobApplicationStats" ADD CONSTRAINT "JobApplicationStats_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
