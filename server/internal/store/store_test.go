package store

import (
	"path/filepath"
	"testing"
)

func TestOpen(t *testing.T) {
	t.Parallel()
	path := filepath.Join(t.TempDir(), "data.json")

	st, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}

	d := st.Get()
	if d.Version != currentVersion || len(d.Cases) == 0 || d.Memories == nil || d.Secret == "" || d.VisitorToken == "" {
		t.Fatalf("a new file: version %d, %d cases, memories %v, or no secret", d.Version, len(d.Cases), d.Memories)
	}

	if d.Settings.StartDate != DefaultStartDate {
		t.Errorf("a new file's birthday: %q, want %q", d.Settings.StartDate, DefaultStartDate)
	}

	err = st.Update(func(d *Data) error {
		d.Case(2).Date = "2026-12-15"
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}

	// Saved: opening again finds it, and the same secrets.
	again, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}

	if got := again.Get(); got.Case(2).Date != "2026-12-15" || got.Secret != d.Secret || got.VisitorToken != d.VisitorToken {
		t.Errorf("opened again: date %q, or other secrets", got.Case(2).Date)
	}
}
