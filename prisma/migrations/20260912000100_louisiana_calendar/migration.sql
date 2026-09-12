-- Remove only the obsolete, empty party-primary rows from the foundation seed.
-- Foreign keys deliberately abort the migration if any linked data has since been added.
DELETE FROM "Race" WHERE state = 'LA' AND office = 'H' AND stage IN ('primary-dem', 'primary-rep');
UPDATE "Race" SET "electionDate" = '2026-11-03' WHERE state = 'LA' AND office = 'H' AND stage = 'general';
