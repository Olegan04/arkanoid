package model

import "time"

type GameResult struct {
	ID          int64     `json:"id"`
	PlayerID    int64     `json:"player_id"`
	PlayerName  string    `json:"player_name"`
	Score       int       `json:"score"`
	DurationSec int       `json:"duration_sec"`
	LivesSpent  int       `json:"lives_spent"`
	IsTest      bool      `json:"is_test"`
	CreatedAt   time.Time `json:"created_at"`
}
