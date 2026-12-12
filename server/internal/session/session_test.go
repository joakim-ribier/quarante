package session

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/store"
)

const maxAge = time.Hour

// open returns the sessions of the file at path, at *now.
func open(t *testing.T, path string, now *time.Time) *Sessions {
	t.Helper()

	st, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}

	return New(st, func() time.Time { return *now }, maxAge)
}

func login(t *testing.T, s *Sessions) string {
	t.Helper()

	token, err := s.Open()
	if err != nil {
		t.Fatal(err)
	}

	return token
}

func TestSessions_Close(t *testing.T) {
	t.Parallel()

	now := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	s := open(t, filepath.Join(t.TempDir(), "data.json"), &now)
	phone, computer := login(t, s), login(t, s)

	if err := s.Close(phone); err != nil {
		t.Fatal(err)
	}

	if s.IsOpen(phone) || !s.IsOpen(computer) {
		t.Error("want the session closed ended, and it alone")
	}

	if s.IsOpen("") || s.IsOpen("made up") {
		t.Error("a token of no session is accepted")
	}

	if err := s.Close("made up"); err != nil {
		t.Errorf("Close of no session: %v", err)
	}
}

func TestSessions_Expire(t *testing.T) {
	t.Parallel()

	now := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	s := open(t, filepath.Join(t.TempDir(), "data.json"), &now)
	token := login(t, s)

	now = now.Add(maxAge)

	if s.IsOpen(token) {
		t.Error("still open after maxAge")
	}

	login(t, s)

	if n := len(s.store.Get().Sessions); n != 1 {
		t.Errorf("%d sessions kept, want the expired one gone", n)
	}
}

func TestSessions_OutliveARestart(t *testing.T) {
	t.Parallel()

	now := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	path := filepath.Join(t.TempDir(), "data.json")
	token := login(t, open(t, path, &now))

	if !open(t, path, &now).IsOpen(token) {
		t.Error("logged out by a restart")
	}

	b, err := os.ReadFile(path) //nolint:gosec // G304: the test's own file
	if err != nil {
		t.Fatal(err)
	}

	if strings.Contains(string(b), token) {
		t.Error("the token itself is in the file, want its hash alone")
	}
}
