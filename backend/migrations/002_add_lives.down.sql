DROP INDEX IF EXISTS idx_game_results_score;
ALTER TABLE game_results DROP CONSTRAINT IF EXISTS check_lives_spent;
ALTER TABLE game_results DROP COLUMN IF EXISTS lives_spent;

CREATE INDEX IF NOT EXISTS idx_game_results_score
    ON game_results (score DESC, created_at ASC);