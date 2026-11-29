-- Добавляем колонку lives_left
ALTER TABLE game_results ADD COLUMN lives_spent INT NOT NULL DEFAULT 0;
ALTER TABLE game_results ADD CONSTRAINT check_lives_spent CHECK (lives_spent >= 0);

-- Меняем индекс
DROP INDEX IF EXISTS idx_game_results_score;
CREATE INDEX idx_game_results_score 
    ON game_results (score DESC, duration_sec ASC, lives_spent ASC);