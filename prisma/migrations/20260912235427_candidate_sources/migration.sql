-- AlterTable
ALTER TABLE "Candidate" ADD COLUMN     "summaryUrl" TEXT,
ADD COLUMN     "wikipediaTitle" TEXT;

-- CreateTable
CREATE TABLE "CandidateCommittee" (
    "committeeId" TEXT NOT NULL,
    "fecId" TEXT NOT NULL,
    "designation" TEXT NOT NULL,

    CONSTRAINT "CandidateCommittee_pkey" PRIMARY KEY ("committeeId","fecId")
);

-- CreateIndex
CREATE INDEX "CandidateCommittee_fecId_idx" ON "CandidateCommittee"("fecId");
