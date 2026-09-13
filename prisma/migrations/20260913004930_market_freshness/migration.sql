-- AlterTable
ALTER TABLE "Market" ADD COLUMN     "scope" TEXT,
ADD COLUMN     "sourceUrl" TEXT,
ALTER COLUMN "probability" DROP NOT NULL,
ALTER COLUMN "updatedAt" DROP NOT NULL;
