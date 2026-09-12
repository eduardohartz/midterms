-- Trigram search (plan.md "Search"). The indexes are also declared in schema.prisma
-- so later `prisma migrate dev` runs keep them instead of generating DROP INDEX.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "Candidate_name_trgm_idx" ON "Candidate" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Committee_name_trgm_idx" ON "Committee" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Group_name_trgm_idx" ON "Group" USING GIN ("name" gin_trgm_ops);
