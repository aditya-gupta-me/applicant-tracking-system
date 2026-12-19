-- CreateTable
CREATE TABLE "candidate_project" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "technologiesUsed" TEXT NOT NULL,
    "gitHubUrl" TEXT,
    "deployedUrl" TEXT,
    "otherUrls" TEXT[],

    CONSTRAINT "candidate_project_pkey" PRIMARY KEY ("id")
);
