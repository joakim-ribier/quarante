// Package session keeps the admin's logins on the server: logging out ends
// one for good, whoever holds a copy of its cookie.
package session

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"slices"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/store"
)

const tokenBytes = 32

// Sessions are the admin's sessions, in the store.
type Sessions struct {
	store  *store.Store
	now    func() time.Time
	maxAge time.Duration
}

// New returns the sessions kept in st, each lasting maxAge.
func New(st *store.Store, now func() time.Time, maxAge time.Duration) *Sessions {
	return &Sessions{store: st, now: now, maxAge: maxAge}
}

// Open starts a session and returns its token, kept nowhere here. The expired
// ones go.
func (s *Sessions) Open() (string, error) {
	token, err := store.RandomToken(tokenBytes)
	if err != nil {
		return "", fmt.Errorf("new session: %w", err)
	}

	now := s.now()

	err = s.store.Update(func(d *store.Data) error {
		d.Sessions = slices.DeleteFunc(d.Sessions, func(o store.Session) bool { return !now.Before(o.ExpiresAt) })
		d.Sessions = append(d.Sessions, store.Session{TokenHash: hash(token), ExpiresAt: now.Add(s.maxAge)})

		return nil
	})
	if err != nil {
		return "", fmt.Errorf("save session: %w", err)
	}

	return token, nil
}

// IsOpen tells whether token opened a session that has not ended.
func (s *Sessions) IsOpen(token string) bool {
	h, now := hash(token), s.now()

	return slices.ContainsFunc(s.store.Get().Sessions, func(o store.Session) bool {
		return o.TokenHash == h && now.Before(o.ExpiresAt)
	})
}

// Close ends the session of token, if there is one.
func (s *Sessions) Close(token string) error {
	if !s.IsOpen(token) {
		return nil
	}

	h := hash(token)

	err := s.store.Update(func(d *store.Data) error {
		d.Sessions = slices.DeleteFunc(d.Sessions, func(o store.Session) bool { return o.TokenHash == h })
		return nil
	})
	if err != nil {
		return fmt.Errorf("end session: %w", err)
	}

	return nil
}

// hash needs no salt nor slowness: a token is random, and long.
func hash(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}
