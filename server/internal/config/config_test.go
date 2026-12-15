package config

import (
	"strings"
	"testing"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/auth"
)

const (
	admin    = "QUARANTE_ADMIN_PASSWORD"
	now      = "QUARANTE_NOW"
	dev      = "QUARANTE_DEV"
	smtpPort = "QUARANTE_SMTP_PORT"
)

// enough is as long as a password must be.
var enough = strings.Repeat("x", minPasswordLen)

// read reads the settings of env alone.
func read(env map[string]string) (Config, error) {
	return Read(func(key string) string { return env[key] })
}

func TestRead_Defaults(t *testing.T) {
	t.Parallel()

	cfg, err := read(map[string]string{
		admin:                enough,
		"QUARANTE_DATA":      "elsewhere",
		"QUARANTE_SMTP_USER": "login@example.org",
	})
	if err != nil {
		t.Fatal(err)
	}

	isDefault := cfg.Addr == "127.0.0.1:8080" && cfg.PlacesPath == "elsewhere/cities1000.txt" && cfg.CacheDir == "cache" &&
		cfg.SMTP.From == "login@example.org" && !cfg.IsDev
	if !isDefault {
		t.Errorf("Read() = %+v, want the defaults", cfg)
	}
}

func TestRead_Password(t *testing.T) {
	t.Parallel()

	hash, err := HashPassword(enough)
	if err != nil {
		t.Fatal(err)
	}

	typed, err := read(map[string]string{admin: enough})
	if err != nil || !typed.IsPasswordInClear || !auth.IsPassword(typed.AdminPasswordHash, enough) {
		t.Errorf("password as typed: %+v, %v", typed, err)
	}

	hashed, err := read(map[string]string{admin: hash})
	if err != nil || hashed.IsPasswordInClear || hashed.AdminPasswordHash != hash {
		t.Errorf("password hashed: %+v, %v", hashed, err)
	}
}

func TestRead_FixedNow(t *testing.T) {
	t.Parallel()

	cfg, err := read(map[string]string{
		admin: "dev",
		dev:   "1",
		now:   "2027-01-02T08:00:00+04:00",
	})
	if err != nil {
		t.Fatal(err)
	}

	start := time.Date(2027, 1, 2, 4, 0, 0, 0, time.UTC)
	if since := cfg.Now().Sub(start); since < 0 || since > time.Minute {
		t.Errorf("Now() is %v after QUARANTE_NOW, want it to run on from there", since)
	}
}

func TestRead_Refused(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		env  map[string]string
		// names is the variable the error must name.
		names string
	}{
		{name: "no password", env: map[string]string{}, names: admin},
		{name: "short password", env: map[string]string{admin: "short"}, names: admin},
		{name: "port not a number", env: map[string]string{admin: enough, smtpPort: "smtp"}, names: smtpPort},
		{name: "fixed now in production", env: map[string]string{admin: enough, now: "2027-01-02T08:00:00Z"}, names: now},
		{name: "fixed now not a time", env: map[string]string{admin: "dev", dev: "1", now: "tomorrow"}, names: now},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if _, err := read(tt.env); err == nil || !strings.Contains(err.Error(), tt.names) {
				t.Errorf("Read() error = %v, want one naming %s", err, tt.names)
			}
		})
	}
}
