-- AlterTable
ALTER TABLE "Committee" ADD COLUMN     "crawlCompletedAt" TIMESTAMP(3),
ADD COLUMN     "crawlDepth" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "CommitteeFlags" ADD COLUMN     "attributionWarning" TEXT;

-- AlterTable
ALTER TABLE "GroupRoot" ADD COLUMN     "donorsDisclosed" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Receipt" ADD COLUMN     "sourceUrl" TEXT;
