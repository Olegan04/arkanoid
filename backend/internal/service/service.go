package service

import (
	"context"
	"errors"
	"strings"
	"unicode/utf8"

	"arkanoid/internal/model"
	"arkanoid/internal/repository"
)

var (
	ErrInvalidName     = errors.New("invalid name")
	ErrInvalidScore    = errors.New("invalid score")
	ErrInvalidDuration = errors.New("invalid duration")
	ErrInvalidLives    = errors.New("invalid lives_spent")
)

type Service struct {
	repo *repository.Repository
}

func New(repo *repository.Repository) *Service { return &Service{repo: repo} }

func (s *Service) SaveResult(ctx context.Context, name string, score, durationSec, livesSpent int, isTest bool) (*model.GameResult, error) {
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > 50 {
		return nil, ErrInvalidName
	}
	if score < 0 || score > 1_000_000 {
		return nil, ErrInvalidScore
	}
	if durationSec <= 0 || durationSec > 24*3600 {
		return nil, ErrInvalidDuration
	}
	if livesSpent < 0 || livesSpent > 10 {
		return nil, ErrInvalidLives
	}
	if strings.EqualFold(name, "tester") {
		isTest = true
	}

	return s.repo.SaveResult(ctx, name, score, durationSec, livesSpent, isTest)
}

func (s *Service) Leaderboard(ctx context.Context, limit int) ([]model.GameResult, error) {
	if limit <= 0 || limit > 100 {
		limit = 10
	}
	return s.repo.Leaderboard(ctx, limit)
}

func (s *Service) PlayerBest(ctx context.Context, name string) (*model.GameResult, error) {
	return s.repo.PlayerBest(ctx, strings.TrimSpace(name))
}
