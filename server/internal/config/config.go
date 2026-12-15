// Package config reads the server's settings, all environment variables:
//
//	QUARANTE_ADMIN_PASSWORD  the admin's password (required): its hash, which make
//	                         install writes in place of the password typed, or itself
//	                         (12 characters at least outside development)
//	QUARANTE_ADDR            listening address (default 127.0.0.1:8080)
//	QUARANTE_DATA            data folder: data.json, photos/ and originals/ (default ./data)
//	QUARANTE_CACHE           cache folder: what is made again when missing, the photos'
//	                         thumbnails (thumbs/) (default ./cache)
//	QUARANTE_PUBLIC_URL      the site's address, for the visitor's link (default: from the request)
//	QUARANTE_PLACES          GeoNames' towns list, to name where photos were taken
//	                         (default: cities1000.txt in the data folder; `make places`)
//	QUARANTE_SMTP_HOST       the SMTP server of the reminder mails; empty: no mail
//	                         (in development, mails are logged instead)
//	QUARANTE_SMTP_PORT       587 (STARTTLS, default) or 465 (TLS)
//	QUARANTE_SMTP_USER       its login, and QUARANTE_SMTP_PASSWORD its password
//	QUARANTE_SMTP_FROM       the sender's address, under the name set in Settings › Mails (default: QUARANTE_SMTP_USER)
//	QUARANTE_SMTP_REPLY_TO   where the visitor's replies go (default: the sender)
//	QUARANTE_DEV=1           local development: cookies without Secure, QUARANTE_NOW allowed
//	QUARANTE_NOW             with QUARANTE_DEV=1, a fixed "now" (RFC 3339) to try any day
package config

import (
	"errors"
	"fmt"
	"path/filepath"
	"strconv"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/auth"
	"github.com/joakim-ribier/quarante/server/internal/mail"
)

// minPasswordLen is the admin password's shortest length outside development:
// the site is on the Internet. scripts/init.sh asks as much.
const minPasswordLen = 12

const passwordKey = "QUARANTE_ADMIN_PASSWORD" //nolint:gosec // G101: the setting's name, not its value

// Config is the server's environment, read once.
type Config struct {
	// AdminPasswordHash is auth.HashPassword's.
	AdminPasswordHash string
	// IsPasswordInClear: QUARANTE_ADMIN_PASSWORD is not a hash yet.
	IsPasswordInClear bool
	Addr              string
	DataDir           string
	CacheDir          string
	PublicURL         string
	PlacesPath        string
	SMTP              mail.Config
	IsDev             bool
	// Now is the clock: the real one, or QUARANTE_NOW's.
	Now func() time.Time
}

// environment gives a variable's value, empty if not set.
type environment func(key string) string

// Read reads and checks the settings getenv gives: os.Getenv, but in tests.
func Read(getenv func(key string) string) (Config, error) {
	env := environment(getenv)
	dataDir := env.or("QUARANTE_DATA", "data")
	cfg := Config{
		Addr:       env.or("QUARANTE_ADDR", "127.0.0.1:8080"),
		DataDir:    dataDir,
		CacheDir:   env.or("QUARANTE_CACHE", "cache"),
		PublicURL:  env("QUARANTE_PUBLIC_URL"),
		PlacesPath: env.or("QUARANTE_PLACES", filepath.Join(dataDir, "cities1000.txt")),
		IsDev:      env("QUARANTE_DEV") == "1",
	}

	var err error
	if cfg.AdminPasswordHash, err = readPassword(env, cfg.IsDev); err != nil {
		return Config{}, err
	}

	cfg.IsPasswordInClear = cfg.AdminPasswordHash != env(passwordKey)

	if cfg.SMTP, err = readSMTP(env); err != nil {
		return Config{}, err
	}

	if cfg.Now, err = readClock(env, cfg.IsDev); err != nil {
		return Config{}, err
	}

	return cfg, nil
}

// readPassword gives the hash of the admin's password, set as it is or hashed
// already.
func readPassword(env environment, isDev bool) (string, error) {
	password := env(passwordKey)

	switch {
	case password == "":
		return "", errors.New(passwordKey + " is required")
	case auth.IsPasswordHash(password):
		return password, nil
	case isDev:
		return auth.HashPassword(password)
	default:
		return HashPassword(password)
	}
}

// HashPassword gives the hash to set as QUARANTE_ADMIN_PASSWORD, once password
// is checked to be long enough.
func HashPassword(password string) (string, error) {
	if len([]rune(password)) < minPasswordLen {
		return "", fmt.Errorf(passwordKey+": %d characters at least", minPasswordLen)
	}

	hash, err := auth.HashPassword(password)
	if err != nil {
		return "", fmt.Errorf(passwordKey+": %w", err)
	}

	return hash, nil
}

func readSMTP(env environment) (mail.Config, error) {
	smtp := mail.Config{
		Host:     env("QUARANTE_SMTP_HOST"),
		User:     env("QUARANTE_SMTP_USER"),
		Password: env("QUARANTE_SMTP_PASSWORD"),
		From:     env.or("QUARANTE_SMTP_FROM", env("QUARANTE_SMTP_USER")),
		ReplyTo:  env("QUARANTE_SMTP_REPLY_TO"),
	}

	if port := env("QUARANTE_SMTP_PORT"); port != "" {
		p, err := strconv.Atoi(port)
		if err != nil {
			return mail.Config{}, fmt.Errorf("QUARANTE_SMTP_PORT: %w", err)
		}

		smtp.Port = p
	}

	return smtp, nil
}

func readClock(env environment, isDev bool) (func() time.Time, error) {
	fixed := env("QUARANTE_NOW")
	if fixed == "" {
		return time.Now, nil
	}

	if !isDev {
		return nil, errors.New("QUARANTE_NOW needs QUARANTE_DEV=1")
	}

	start, err := time.Parse(time.RFC3339, fixed)
	if err != nil {
		return nil, fmt.Errorf("QUARANTE_NOW: %w", err)
	}
	// The fixed time runs on from start, so openings get distinct times.
	offset := time.Since(start)

	return func() time.Time { return time.Now().Add(-offset) }, nil
}

func (env environment) or(key, fallback string) string {
	if v := env(key); v != "" {
		return v
	}

	return fallback
}
