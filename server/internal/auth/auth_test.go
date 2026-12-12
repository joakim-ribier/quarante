package auth

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestLimiter(t *testing.T) {
	t.Parallel()

	start := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	l := NewLimiter(2, time.Minute)

	l.Fail("a", start)
	l.Fail("a", start)

	if l.Allowed("a", start) {
		t.Error("after 2 failures: allowed, want blocked")
	}

	if !l.Allowed("b", start) {
		t.Error("another client: blocked, want allowed")
	}

	if !l.Allowed("a", start.Add(time.Minute)) {
		t.Error("after the window: blocked, want allowed")
	}

	l.Fail("a", start)
	l.Fail("a", start)
	l.Reset("a")

	if !l.Allowed("a", start) {
		t.Error("after reset: blocked, want allowed")
	}
}

func TestLimiter_Take(t *testing.T) {
	t.Parallel()

	start := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	l := NewLimiter(2, time.Minute)

	for range 2 {
		if !l.Take("a", start) {
			t.Error("within the limit: refused")
		}
	}

	if l.Take("a", start) {
		t.Error("past the limit: accepted")
	}

	if !l.Take("b", start) || !l.Take("a", start.Add(time.Minute)) {
		t.Error("another client, or after the window: refused")
	}
}

func TestPassword(t *testing.T) {
	t.Parallel()

	hash, err := HashPassword("a good password")
	if err != nil {
		t.Fatal(err)
	}

	if !IsPasswordHash(hash) || IsPasswordHash("a good password") {
		t.Error("IsPasswordHash does not tell the hash from the password")
	}

	if !IsPassword(hash, "a good password") || IsPassword(hash, "another") || IsPassword("", "") {
		t.Error("IsPassword accepts another password, or refuses the right one")
	}
}

// cookieRequest returns a request carrying the cookies w set.
func cookieRequest(w *httptest.ResponseRecorder) *http.Request {
	r := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	for _, c := range w.Result().Cookies() {
		r.AddCookie(c)
	}

	return r
}

func TestSigner_Admin(t *testing.T) {
	t.Parallel()

	w := httptest.NewRecorder()
	Signer{Secure: true}.SetAdmin(w, "token")

	if c := w.Result().Cookies()[0]; !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteLaxMode {
		t.Errorf("cookie = %+v, want HttpOnly, Secure and SameSite", c)
	}

	if got := AdminToken(cookieRequest(w)); got != "token" {
		t.Errorf("AdminToken = %q, want the one set", got)
	}
}

func TestSigner_VisitorFollowsToken(t *testing.T) {
	t.Parallel()

	s := Signer{Secret: []byte("secret")}
	w := httptest.NewRecorder()
	s.SetVisitor(w, "token-1")

	r := cookieRequest(w)
	if !s.IsVisitor(r, "token-1") {
		t.Error("with its token: rejected")
	}

	if s.IsVisitor(r, "token-2") {
		t.Error("after a new token: accepted")
	}
}
