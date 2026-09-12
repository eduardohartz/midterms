-- CreateEnum
CREATE TYPE "Office" AS ENUM ('H', 'S', 'G');

-- CreateEnum
CREATE TYPE "Party" AS ENUM ('DEM', 'REP', 'IND', 'LIB', 'GRN', 'OTH');

-- CreateEnum
CREATE TYPE "SupportKind" AS ENUM ('CONTRIBUTION', 'IE_SUPPORT', 'IE_OPPOSE', 'COORDINATED', 'COMM_SUPPORT', 'COMM_OPPOSE', 'EARMARKED');

-- CreateEnum
CREATE TYPE "DataOrigin" AS ENUM ('BULK', 'EFILE', 'API');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('KALSHI', 'POLYMARKET');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('COMMITTEE', 'ORG', 'INDIVIDUAL', 'INDIVIDUALS_AGG');

-- CreateTable
CREATE TABLE "Race" (
    "id" TEXT NOT NULL,
    "office" "Office" NOT NULL,
    "state" TEXT NOT NULL,
    "district" INTEGER,
    "special" BOOLEAN NOT NULL DEFAULT false,
    "stage" TEXT NOT NULL DEFAULT 'general',
    "electionDate" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,

    CONSTRAINT "Race_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Candidate" (
    "id" TEXT NOT NULL,
    "raceId" TEXT NOT NULL,
    "fecId" TEXT,
    "name" TEXT NOT NULL,
    "party" "Party" NOT NULL,
    "incumbent" BOOLEAN NOT NULL DEFAULT false,
    "nominee" BOOLEAN NOT NULL DEFAULT false,
    "photoUrl" TEXT,
    "photoCredit" TEXT,
    "website" TEXT,
    "summary" TEXT,
    "wikidataId" TEXT,
    "bioguideId" TEXT,

    CONSTRAINT "Candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateTotals" (
    "fecId" TEXT NOT NULL,
    "receipts" DECIMAL(14,2) NOT NULL,
    "disbursements" DECIMAL(14,2) NOT NULL,
    "cashOnHand" DECIMAL(14,2) NOT NULL,
    "fromCommittees" DECIMAL(14,2) NOT NULL,
    "coverageEnd" TIMESTAMP(3),

    CONSTRAINT "CandidateTotals_pkey" PRIMARY KEY ("fecId")
);

-- CreateTable
CREATE TABLE "Committee" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT,
    "designation" TEXT,
    "orgType" TEXT,
    "party" TEXT,
    "connectedOrg" TEXT,
    "firstFileDate" TIMESTAMP(3),
    "filingFrequency" TEXT,
    "totalReceipts" DECIMAL(14,2),
    "receiptsThrough" TIMESTAMP(3),
    "watched" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Committee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Support" (
    "id" TEXT NOT NULL,
    "committeeId" TEXT NOT NULL,
    "candFecId" TEXT NOT NULL,
    "kind" "SupportKind" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "date" TIMESTAMP(3),
    "origin" "DataOrigin" NOT NULL,
    "memo" BOOLEAN NOT NULL DEFAULT false,
    "payee" TEXT,

    CONSTRAINT "Support_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Receipt" (
    "id" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "sourceType" "SourceType" NOT NULL,
    "sourceCmteId" TEXT,
    "sourceName" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "date" TIMESTAMP(3),

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommitteeRoot" (
    "committeeId" TEXT NOT NULL,
    "rootKey" TEXT NOT NULL,
    "share" DOUBLE PRECISION NOT NULL,
    "path" JSONB NOT NULL,

    CONSTRAINT "CommitteeRoot_pkey" PRIMARY KEY ("committeeId","rootKey")
);

-- CreateTable
CREATE TABLE "CommitteeFlags" (
    "committeeId" TEXT NOT NULL,
    "passThrough" BOOLEAN NOT NULL DEFAULT false,
    "passThroughText" TEXT,
    "donorsPending" BOOLEAN NOT NULL DEFAULT false,
    "nextReportDue" TIMESTAMP(3),
    "undisclosedSources" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CommitteeFlags_pkey" PRIMARY KEY ("committeeId")
);

-- CreateTable
CREATE TABLE "Group" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "donorsDisclosed" BOOLEAN NOT NULL DEFAULT true,
    "sourceUrl" TEXT NOT NULL,

    CONSTRAINT "Group_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "GroupRoot" (
    "rootKey" TEXT NOT NULL,
    "groupSlug" TEXT NOT NULL,

    CONSTRAINT "GroupRoot_pkey" PRIMARY KEY ("rootKey")
);

-- CreateTable
CREATE TABLE "Market" (
    "id" TEXT NOT NULL,
    "raceId" TEXT,
    "platform" "Platform" NOT NULL,
    "externalId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "party" "Party",
    "probability" DOUBLE PRECISION NOT NULL,
    "volume" DOUBLE PRECISION,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Market_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarketPoint" (
    "marketId" TEXT NOT NULL,
    "t" TIMESTAMP(3) NOT NULL,
    "p" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "MarketPoint_pkey" PRIMARY KEY ("marketId","t")
);

-- CreateTable
CREATE TABLE "ResultRow" (
    "raceId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "votes" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResultRow_pkey" PRIMARY KEY ("raceId","candidateId")
);

-- CreateTable
CREATE TABLE "RaceStatus" (
    "raceId" TEXT NOT NULL,
    "reportingPct" DOUBLE PRECISION,
    "calledCandidateId" TEXT,
    "calledBy" TEXT,
    "calledAt" TIMESTAMP(3),
    "calledUrl" TEXT,
    "sourceUpdatedAt" TIMESTAMP(3),
    "flagged" TEXT,

    CONSTRAINT "RaceStatus_pkey" PRIMARY KEY ("raceId")
);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "JobRun" (
    "id" SERIAL NOT NULL,
    "job" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),
    "ok" BOOLEAN NOT NULL DEFAULT false,
    "message" TEXT,

    CONSTRAINT "JobRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Candidate_raceId_idx" ON "Candidate"("raceId");

-- CreateIndex
CREATE INDEX "Candidate_fecId_idx" ON "Candidate"("fecId");

-- CreateIndex
CREATE UNIQUE INDEX "Candidate_raceId_fecId_key" ON "Candidate"("raceId", "fecId");

-- CreateIndex
CREATE INDEX "Committee_name_idx" ON "Committee"("name");

-- CreateIndex
CREATE INDEX "Support_candFecId_kind_idx" ON "Support"("candFecId", "kind");

-- CreateIndex
CREATE INDEX "Support_committeeId_idx" ON "Support"("committeeId");

-- CreateIndex
CREATE INDEX "Receipt_recipientId_idx" ON "Receipt"("recipientId");

-- CreateIndex
CREATE INDEX "Receipt_sourceKey_idx" ON "Receipt"("sourceKey");

-- CreateIndex
CREATE UNIQUE INDEX "Market_platform_externalId_key" ON "Market"("platform", "externalId");

-- CreateIndex
CREATE INDEX "JobRun_job_startedAt_idx" ON "JobRun"("job", "startedAt");

-- AddForeignKey
ALTER TABLE "Candidate" ADD CONSTRAINT "Candidate_raceId_fkey" FOREIGN KEY ("raceId") REFERENCES "Race"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Support" ADD CONSTRAINT "Support_committeeId_fkey" FOREIGN KEY ("committeeId") REFERENCES "Committee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "Committee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupRoot" ADD CONSTRAINT "GroupRoot_groupSlug_fkey" FOREIGN KEY ("groupSlug") REFERENCES "Group"("slug") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Market" ADD CONSTRAINT "Market_raceId_fkey" FOREIGN KEY ("raceId") REFERENCES "Race"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MarketPoint" ADD CONSTRAINT "MarketPoint_marketId_fkey" FOREIGN KEY ("marketId") REFERENCES "Market"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultRow" ADD CONSTRAINT "ResultRow_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RaceStatus" ADD CONSTRAINT "RaceStatus_raceId_fkey" FOREIGN KEY ("raceId") REFERENCES "Race"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
