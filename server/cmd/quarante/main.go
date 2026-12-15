// Command quarante serves Quarante's API. nginx serves the built pages and
// passes /api/ to it.
// Its settings are environment variables: internal/config.
// "quarante hash-password" reads a password and writes its hash, for
// QUARANTE_ADMIN_PASSWORD (make hash-password).
package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/auth"
	"github.com/joakim-ribier/quarante/server/internal/config"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/handler"
	"github.com/joakim-ribier/quarante/server/internal/mail"
	"github.com/joakim-ribier/quarante/server/internal/place"
	"github.com/joakim-ribier/quarante/server/internal/reminder"
	"github.com/joakim-ribier/quarante/server/internal/session"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

func main() {
	log := slog.New(slog.NewTextHandler(os.Stderr, nil))

	if len(os.Args) > 1 && os.Args[1] == "hash-password" {
		if err := hashPassword(os.Stdin, os.Stdout); err != nil {
			log.Error("password not hashed", "error", err)
			os.Exit(1)
		}

		return
	}

	if err := run(log); err != nil {
		log.Error("quarante stopped", "error", err)
		os.Exit(1)
	}
}

// hashPassword writes the hash of the password in reads, whole.
func hashPassword(in io.Reader, out io.Writer) error {
	password, err := io.ReadAll(in)
	if err != nil {
		return err
	}

	hash, err := config.HashPassword(string(password))
	if err != nil {
		return err
	}

	_, err = fmt.Fprintln(out, hash)

	return err
}

func run(log *slog.Logger) error {
	cfg, err := config.Read(os.Getenv)
	if err != nil {
		return err
	}

	if cfg.IsPasswordInClear && !cfg.IsDev {
		log.Warn("the admin's password is in clear in .env: make hash-password")
	}

	folders := gift.Folders{
		Photos:    filepath.Join(cfg.DataDir, "photos"),
		Originals: filepath.Join(cfg.DataDir, "originals"),
		Thumbs:    filepath.Join(cfg.CacheDir, "thumbs"),
	}
	for _, dir := range []string{folders.Photos, folders.Originals} {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return fmt.Errorf("create data folder: %w", err)
		}
	}

	st, err := store.Open(filepath.Join(cfg.DataDir, "data.json"))
	if err != nil {
		return err
	}

	places, err := openPlaces(cfg.PlacesPath, log)
	if err != nil {
		return err
	}

	gifts, err := gift.New(st, folders, places, cfg.Now, log)
	if err != nil {
		return err
	}
	defer func() {
		if err := gifts.Close(); err != nil {
			log.Warn("close photo folders", "error", err)
		}
	}()

	// Those of photos stored before thumbnails, or of a cache emptied: a
	// few seconds, the pages meanwhile make those they ask for.
	go gifts.MakeMissingThumbs()

	var mailer handler.Mailer // nil interface: no mail

	if rem, err := startReminders(cfg, gifts, log); err != nil {
		return err
	} else if rem != nil {
		mailer = rem
	}

	api := handler.New(handler.Config{
		Gifts:             gifts,
		Reminder:          mailer,
		Signer:            auth.Signer{Secret: []byte(st.Get().Secret), Secure: !cfg.IsDev},
		Sessions:          session.New(st, cfg.Now, auth.AdminMaxAge),
		AdminPasswordHash: cfg.AdminPasswordHash,
		PublicURL:         cfg.PublicURL,
		Now:               cfg.Now,
		Log:               log,
	})

	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           api.Routes(),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       60 * time.Second, // photo uploads from a phone
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}
	log.Info("quarante listening", "addr", srv.Addr, "dev", cfg.IsDev)

	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}

	return nil
}

// startReminders sends the reminder mails in the background, and returns
// them for the test mail and her souvenirs; nil when the server sends no
// mail.
func startReminders(cfg config.Config, gifts *gift.Service, log *slog.Logger) (*reminder.Reminder, error) {
	var sender mail.Sender

	switch {
	case cfg.SMTP.IsSet():
		s, err := mail.New(cfg.SMTP)
		if err != nil {
			return nil, err
		}

		sender = s
	case cfg.IsDev:
		sender = mail.Log{Log: log}
	default:
		log.Info("no SMTP server: no reminder mail (QUARANTE_SMTP_HOST)")
		return nil, nil
	}

	if cfg.PublicURL == "" {
		log.Warn("no QUARANTE_PUBLIC_URL: no reminder mail, its link needs the site's address")
		return nil, nil
	}

	rem := reminder.New(reminder.Config{Gifts: gifts, Mail: sender, PublicURL: cfg.PublicURL, Log: log, Now: cfg.Now})
	go rem.Run(context.Background())

	log.Info("reminder mails on", "smtp", cfg.SMTP.Host)

	return rem, nil
}

// openPlaces reads the towns list. Without it photos simply get no town:
// it is optional, and downloaded apart (`make places`).
func openPlaces(path string, log *slog.Logger) (gift.Places, error) {
	idx, err := place.Open(path)
	switch {
	case errors.Is(err, fs.ErrNotExist):
		log.Info("no towns list: photos get no town", "path", path)
		return nil, nil
	case err != nil:
		return nil, err
	}

	log.Info("towns list read", "towns", idx.Len())

	return idx, nil
}
