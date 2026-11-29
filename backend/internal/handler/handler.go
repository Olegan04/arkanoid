package handler

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"

	"arkanoid/internal/model"
	"arkanoid/internal/repository"
	"arkanoid/internal/service"
)

type Handler struct {
	svc *service.Service
}

func New(svc *service.Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) Health(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

type saveResultReq struct {
	Name        string `json:"name"`
	Score       int    `json:"score"`
	DurationSec int    `json:"duration_sec"`
	LivesSpent  int    `json:"lives_spent"`
	IsTest      bool   `json:"is_test"`
}

func (h *Handler) SaveResult(w http.ResponseWriter, r *http.Request) {
	var req saveResultReq
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid json")
		return
	}
	res, err := h.svc.SaveResult(r.Context(), req.Name, req.Score, req.DurationSec, req.LivesSpent, req.IsTest)
	if err != nil {
		switch {
		case errors.Is(err, service.ErrInvalidName),
			errors.Is(err, service.ErrInvalidScore),
			errors.Is(err, service.ErrInvalidDuration),
			errors.Is(err, service.ErrInvalidLives):
			writeError(w, http.StatusBadRequest, err.Error())
		default:
			log.Printf("SaveResult: %v", err)
			writeError(w, http.StatusInternalServerError, "internal error")
		}
		return
	}
	writeJSON(w, http.StatusCreated, res)
}

func (h *Handler) Leaderboard(w http.ResponseWriter, r *http.Request) {
	limit := 10
	if v := r.URL.Query().Get("limit"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			limit = n
		}
	}
	res, err := h.svc.Leaderboard(r.Context(), limit)
	if err != nil {
		log.Printf("Leaderboard: %v", err)
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	if res == nil {
		res = []model.GameResult{}
	}
	writeJSON(w, http.StatusOK, res)
}

func (h *Handler) PlayerBest(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	res, err := h.svc.PlayerBest(r.Context(), name)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "not found")
			return
		}
		log.Printf("PlayerBest: %v", err)
		writeError(w, http.StatusInternalServerError, "internal error")
		return
	}
	writeJSON(w, http.StatusOK, res)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}
