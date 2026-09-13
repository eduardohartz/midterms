-- AlterTable
ALTER TABLE "RaceStatus" ADD COLUMN     "lastFetchedAt" TIMESTAMP(3),
ADD COLUMN     "manualOverride" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "resultSourceUrl" TEXT;
