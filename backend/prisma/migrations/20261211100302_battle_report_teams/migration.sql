-- AlterTable
ALTER TABLE "battle_reports" ADD COLUMN     "creator_character_id" INTEGER;

-- Teams were { "a": [...], "b": [...] }; they are now a list of teams.
UPDATE battle_reports
SET teams = jsonb_build_array(teams->'a', teams->'b')
WHERE jsonb_typeof(teams) = 'object';
