// Package auth writes and reads the two session cookies (visitor and admin),
// checks the admin's password and limits how often a client may ask.
package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"net"
	"net/http"
	"sync"
	"time"
)

// The session cookies' names.
const (
	VisitorCookie = "q_visit"
	AdminCookie   = "q_admin"

	visitorMaxAge = 400 * 24 * time.Hour // the longest browsers keep a cookie

	// AdminMaxAge is how long an admin's session lasts.
	AdminMaxAge = 30 * 24 * time.Hour
)

// Signer writes the cookies, and signs the visitor's with the store's secret.
type Signer struct {
	Secret []byte
	// Secure sets the Secure flag; off only in local development over http.
	Secure bool
}

func (s Signer) mac(msg string) string {
	m := hmac.New(sha256.New, s.Secret)
	m.Write([]byte(msg))

	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

// Equal compares two secrets in constant time.
func Equal(a, b string) bool {
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

func (s Signer) cookie(name, value string, maxAge time.Duration) *http.Cookie {
	// Secure is off only in local development over http (see Signer.Secure).
	return &http.Cookie{ //nolint:gosec // G124: HttpOnly and SameSite are set; Secure follows the deployment
		Name:     name,
		Value:    value,
		Path:     "/",
		MaxAge:   max(int(maxAge.Seconds()), -1),
		HttpOnly: true,
		Secure:   s.Secure,
		SameSite: http.SameSiteLaxMode,
	}
}

// visitorValue depends on the token: a new token logs every visitor out.
func (s Signer) visitorValue(token string) string { return s.mac("visitor:" + token) }

// SetVisitor logs the visitor in.
func (s Signer) SetVisitor(w http.ResponseWriter, token string) {
	http.SetCookie(w, s.cookie(VisitorCookie, s.visitorValue(token), visitorMaxAge))
}

// IsVisitor tells whether r carries the visitor cookie for token.
func (s Signer) IsVisitor(r *http.Request, token string) bool {
	c, err := r.Cookie(VisitorCookie)
	return err == nil && Equal(c.Value, s.visitorValue(token))
}

// SetAdmin gives the admin the cookie of the session opened by token.
func (s Signer) SetAdmin(w http.ResponseWriter, token string) {
	http.SetCookie(w, s.cookie(AdminCookie, token, AdminMaxAge))
}

// ClearAdmin takes the admin's cookie back.
func (s Signer) ClearAdmin(w http.ResponseWriter) {
	// MaxAge -1 deletes the cookie; the attributes are cookie()'s.
	http.SetCookie(w, s.cookie(AdminCookie, "", -time.Second))
}

// AdminToken is the token of the admin's session r carries; empty, none.
func AdminToken(r *http.Request) string {
	c, err := r.Cookie(AdminCookie)
	if err != nil {
		return ""
	}

	return c.Value
}

// Limiter allows a number of failed attempts, or of requests (Take), per
// client within a window.
type Limiter struct {
	limit  int
	window time.Duration

	mu   sync.Mutex
	hits map[string][]time.Time
}

// NewLimiter allows limit of them per client within window.
func NewLimiter(limit int, window time.Duration) *Limiter {
	return &Limiter{limit: limit, window: window, hits: map[string][]time.Time{}}
}

// Allowed tells whether the client may try again at now.
func (l *Limiter) Allowed(client string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()

	return len(l.recent(client, now)) < l.limit
}

// Fail records a failed attempt.
func (l *Limiter) Fail(client string, now time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()

	l.hits[client] = append(l.recent(client, now), now)
}

// Take counts a request of the client at now, unless it has none left: it then
// answers false.
func (l *Limiter) Take(client string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()

	recent := l.recent(client, now)
	if len(recent) >= l.limit {
		return false
	}

	l.hits[client] = append(recent, now)

	return true
}

// Reset forgets a client's failures after a success.
func (l *Limiter) Reset(client string) {
	l.mu.Lock()
	defer l.mu.Unlock()

	delete(l.hits, client)
}

func (l *Limiter) recent(client string, now time.Time) []time.Time {
	var kept []time.Time

	for _, t := range l.hits[client] {
		if now.Sub(t) < l.window {
			kept = append(kept, t)
		}
	}

	if kept == nil {
		delete(l.hits, client)
	} else {
		l.hits[client] = kept
	}

	return kept
}

// ClientIP is the caller's address: the one nginx passes in X-Real-IP when
// the request comes from the local proxy, the connection's otherwise.
func ClientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}

	if ip := net.ParseIP(host); ip != nil && ip.IsLoopback() {
		if forwarded := r.Header.Get("X-Real-IP"); forwarded != "" {
			return forwarded
		}
	}

	return host
}
