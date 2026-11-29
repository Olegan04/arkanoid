package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"arkanoid/internal/model"
)

var ErrNotFound = errors.New("not found")

type Repository struct {
	db *pgxpool.Pool
}

func New(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

func (r *Repository) SaveResult(ctx context.Context, name string, score, durationSec, livesSpent int, isTest bool) (*model.GameResult, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	var playerID int64
	if err := tx.QueryRow(ctx,
		`INSERT INTO players (name) VALUES ($1)
		 ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
		 RETURNING id`, name,
	).Scan(&playerID); err != nil {
		return nil, err
	}

	var res model.GameResult
	if err := tx.QueryRow(ctx,
		`INSERT INTO game_results (player_id, score, duration_sec, lives_spent, is_test)
		 VALUES ($1, $2, $3, $4, $5)
		 RETURNING id, player_id, score, duration_sec, lives_spent, is_test, created_at`,
		playerID, score, durationSec, livesSpent, isTest,
	).Scan(&res.ID, &res.PlayerID, &res.Score, &res.DurationSec, &res.LivesSpent, &res.IsTest, &res.CreatedAt); err != nil {
		return nil, err
	}
	res.PlayerName = name

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &res, nil
}

func (r *Repository) Leaderboard(ctx context.Context, limit int) ([]model.GameResult, error) {
	rows, err := r.db.Query(ctx,
		`SELECT g.id, g.player_id, p.name, g.score, g.duration_sec, g.lives_spent, g.is_test, g.created_at
		 FROM game_results g
		 JOIN players p ON p.id = g.player_id
		 WHERE g.is_test = FALSE
		 ORDER BY g.score DESC, g.duration_sec ASC, g.lives_spent ASC
		 LIMIT $1`, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]model.GameResult, 0, limit)
	for rows.Next() {
		var res model.GameResult
		if err := rows.Scan(&res.ID, &res.PlayerID, &res.PlayerName, &res.Score,
			&res.DurationSec, &res.LivesSpent, &res.IsTest, &res.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, res)
	}
	return out, rows.Err()
}

func (r *Repository) PlayerBest(ctx context.Context, name string) (*model.GameResult, error) {
	var res model.GameResult
	err := r.db.QueryRow(ctx,
		`SELECT g.id, g.player_id, p.name, g.score, g.duration_sec, g.lives_spent, g.is_test, g.created_at
		 FROM game_results g
		 JOIN players p ON p.id = g.player_id
		 WHERE p.name = $1 AND g.is_test = FALSE
		 ORDER BY g.score DESC, g.duration_sec ASC, g.lives_spent ASC
		 LIMIT 1`, name,
	).Scan(&res.ID, &res.PlayerID, &res.PlayerName, &res.Score,
		&res.DurationSec, &res.LivesSpent, &res.IsTest, &res.CreatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &res, nil
}
