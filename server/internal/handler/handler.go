// Package handler is Quarante's HTTP API: the visitor's side under /api, the
// admin's under /api/admin. It only translates HTTP to the gift service and
// back; the rules live in the gift package.
package handler

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/auth"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/session"
)

// Mailer sends the mails the API asks for: tests, a reminder again, her
// souvenir.
type Mailer interface {
	SendTest(ctx context.Context, to string) error
	SendTestSouvenir(ctx context.Context, to string, n int, picture []byte) error
	SendReminder(ctx context.Context, n int) error
	SendSouvenir(ctx context.Context, n int, picture []byte, made time.Time) error
}

// Config is what the API needs.
type Config struct {
	Gifts *gift.Service
	// Reminder sends the test mail and her souvenirs; nil when the server
	// sends no mail.
	Reminder Mailer
	Signer   auth.Signer
	// Sessions are the admin's.
	Sessions *session.Sessions
	// AdminPasswordHash is auth.HashPassword's.
	AdminPasswordHash string
	// PublicURL is the site's address, for the visitor's link; empty, it is
	// worked out from the request.
	PublicURL string
	// Now is the clock; time.Now in production.
	Now func() time.Time
	Log *slog.Logger
}

// Handler serves the API.
type Handler struct {
	gifts          *gift.Service
	reminder       Mailer
	signer         auth.Signer
	sessions       *session.Sessions
	passwordHash   string
	publicURL      string
	now            func() time.Time
	log            *slog.Logger
	adminLimiter   *auth.Limiter
	visitorLimiter *auth.Limiter
	// What a session may ask of the costly routes, per address.
	mailLimiter        *auth.Limiter
	visitorFileLimiter *auth.Limiter
	adminFileLimiter   *auth.Limiter
	zipLimiter         *auth.Limiter
}

// New returns the API handler.
func New(cfg Config) *Handler {
	return &Handler{
		gifts:              cfg.Gifts,
		reminder:           cfg.Reminder,
		signer:             cfg.Signer,
		sessions:           cfg.Sessions,
		passwordHash:       cfg.AdminPasswordHash,
		publicURL:          cfg.PublicURL,
		now:                cfg.Now,
		log:                cfg.Log,
		adminLimiter:       auth.NewLimiter(5, 15*time.Minute),
		visitorLimiter:     auth.NewLimiter(10, 15*time.Minute),
		mailLimiter:        auth.NewLimiter(20, time.Hour),
		visitorFileLimiter: auth.NewLimiter(40, 15*time.Minute),
		// The collage's photos are sent one by one, a hundred at a time.
		adminFileLimiter: auth.NewLimiter(500, 15*time.Minute),
		zipLimiter:       auth.NewLimiter(10, time.Hour),
	}
}

// Routes returns the API router.
func (h *Handler) Routes() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.Recoverer, securityHeaders, sameOrigin)

	r.Route("/api", func(r chi.Router) {
		r.Get("/health", h.health)
		r.Post("/visitor/login", h.visitorLogin)

		r.Group(func(r chi.Router) {
			r.Use(h.requireVisitor)
			r.Get("/calendar", h.calendar)
			r.Post("/cases/{n}/open", h.openCase)
			r.Get("/photos/{n}", h.visitorPhoto)
			r.Get("/memories/{id}", h.visitorMemory(gift.Whole))
			r.Get("/memories/{id}/thumb", h.visitorMemory(gift.Thumb))
			r.Put("/cases/{n}/reply", h.putReply)
			r.With(h.limit(h.visitorFileLimiter)).Post("/cases/{n}/reply/photos", h.addReplyPhoto)
			r.Put("/cases/{n}/reply/photos/{id}/crop", h.setReplyPhotoCrop)
			r.Delete("/cases/{n}/reply/photos/{id}", h.deleteReplyPhoto)
			r.Get("/reply-photos/{n}/{id}", h.visitorReplyPhoto)
			r.With(h.limit(h.visitorFileLimiter)).Post("/cases/{n}/souvenir", h.makeSouvenir)
			r.Get("/souvenirs/{n}", h.visitorSouvenir(gift.Whole))
			r.Get("/souvenirs/{n}/thumb", h.visitorSouvenir(gift.Thumb))
		})

		r.Route("/admin", func(r chi.Router) {
			r.Post("/login", h.adminLogin)
			r.Post("/logout", h.adminLogout)

			r.Group(func(r chi.Router) {
				r.Use(h.requireAdmin)
				r.Get("/me", h.adminMe)
				r.Get("/status", h.adminStatus)
				r.Get("/settings", h.getSettings)
				r.Get("/calendar", h.adminCalendar)
				r.Put("/settings", h.putSettings)
				r.Get("/link", h.visitorLink)
				r.Post("/link", h.renewVisitorLink)
				r.Get("/mail", h.getMail)
				r.Put("/mail", h.putMail)
				r.Put("/mail/from", h.putMailFrom)
				r.Get("/cases", h.listCases)
				r.Get("/cases/{n}", h.getCase)
				r.Put("/cases/{n}", h.putCase)
				r.Delete("/cases/{n}", h.resetCase)
				r.Post("/cases/{n}/swap", h.swapGifts)
				r.Post("/cases/{n}/insert", h.insertCase)
				r.Post("/cases/{n}/remove", h.removeCase)
				r.Post("/cases/{n}/activate", h.activate)
				r.Post("/cases/{n}/deactivate", h.deactivate)
				r.Delete("/cases/{n}/opened", h.forgetOpening)
				r.Delete("/cases/{n}/photo", h.deletePhoto)
				r.Put("/cases/{n}/photo/crop", h.setPhotoCrop)
				r.Get("/photos/{n}", h.adminPhoto)
				r.Get("/reply-photos/{n}/{id}", h.adminReplyPhoto)
				r.Get("/souvenirs/{n}", h.adminSouvenir(gift.Whole))
				r.Get("/souvenirs/{n}/thumb", h.adminSouvenir(gift.Thumb))
				r.Get("/library", h.listLibrary)
				r.Get("/library/{id}", h.libraryFile)
				r.Get("/memories", h.listMemories)
				r.Get("/memories/{id}", h.adminMemory(gift.Whole))
				r.Get("/memories/{id}/thumb", h.adminMemory(gift.Thumb))
				r.Delete("/memories", h.clearMemories)
				r.Delete("/memories/{id}", h.deleteMemory)
				r.Put("/memories/{id}", h.updateMemory)
				r.With(h.limit(h.zipLimiter)).Get("/originals.zip", h.downloadOriginals)

				r.Group(func(r chi.Router) {
					r.Use(h.limit(h.mailLimiter))
					r.Post("/mail/test", h.testMail)
					r.Post("/mail/test/souvenir", h.testSouvenir)
					r.Post("/cases/{n}/mail/reminder", h.resendReminder)
					r.Post("/cases/{n}/mail/souvenir", h.resendSouvenir)
				})

				r.Group(func(r chi.Router) {
					r.Use(h.limit(h.adminFileLimiter))
					r.Post("/cases/{n}/photo", h.uploadPhoto)
					r.Post("/library/{id}/original", h.attachOriginal)
					r.Post("/memories", h.addMemory)
				})
			})
		})
	})

	return r
}

// securityHeaders keeps search engines out, API answers out of caches, and
// the pages out of frames and other sites' referrers.
func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		header := w.Header()
		header.Set("X-Robots-Tag", "noindex, nofollow")
		header.Set("Cache-Control", "no-store")
		header.Set("X-Content-Type-Options", "nosniff")
		header.Set("X-Frame-Options", "DENY")
		header.Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}

// health says the API is up, and nothing more.
func (*Handler) health(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusOK)
}

// sameOrigin refuses a change another site's page asks for with the cookies of
// hers or the admin's browser.
func sameOrigin(next http.Handler) http.Handler {
	protection := http.NewCrossOriginProtection()
	protection.SetDenyHandler(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		writeCode(w, http.StatusForbidden, apierr.OriginRefused)
	}))

	return protection.Handler(next)
}

// limit answers 429 to an address that asks more than l allows.
func (h *Handler) limit(l *auth.Limiter) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if !l.Take(auth.ClientIP(r), h.now()) {
				writeCode(w, http.StatusTooManyRequests, apierr.TooManyRequests)
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}

func (h *Handler) requireVisitor(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !h.signer.IsVisitor(r, h.gifts.VisitorToken()) {
			writeCode(w, http.StatusUnauthorized, apierr.LinkInvalid)
			return
		}

		next.ServeHTTP(w, r)
	})
}

func (h *Handler) requireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !h.sessions.IsOpen(auth.AdminToken(r)) {
			writeCode(w, http.StatusUnauthorized, apierr.LoginRequired)
			return
		}

		next.ServeHTTP(w, r)
	})
}
