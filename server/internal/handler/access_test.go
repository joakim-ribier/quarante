package handler

import (
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
)

// publicRoutes are the only ones that answer without a session.
var publicRoutes = []string{
	"GET /api/health",
	"POST /api/visitor/login",
	"POST /api/admin/login",
	"POST /api/admin/logout",
}

func TestRoutes_WantASession(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	anonymous, visitor := client(t), s.visitor(t)
	param := regexp.MustCompile(`{[^}]+}`)

	routes, ok := s.routes.(chi.Routes)
	if !ok {
		t.Fatal("the API's routes cannot be listed")
	}

	checked := 0

	err := chi.Walk(routes, func(method, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
		if slices.Contains(publicRoutes, method+" "+route) {
			return nil
		}

		checked++
		path := s.url + param.ReplaceAllString(route, "1")

		if status, _ := call(t, anonymous, method, path, ""); status != http.StatusUnauthorized {
			t.Errorf("%s %s without a session: %d, want 401", method, route, status)
		}

		if !strings.HasPrefix(route, "/api/admin/") {
			return nil
		}

		if status, _ := call(t, visitor, method, path, ""); status != http.StatusUnauthorized {
			t.Errorf("%s %s as the visitor: %d, want 401", method, route, status)
		}

		return nil
	})
	if err != nil || checked == 0 {
		t.Fatalf("%d routes checked, err %v", checked, err)
	}
}

func TestHealth(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)

	if status, body := call(t, client(t), http.MethodGet, s.url+"/api/health", ""); status != http.StatusOK || body != "" {
		t.Errorf("health: %d %q, want 200 and nothing else", status, body)
	}
}

func TestAdminStatus(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)

	code, body := call(t, s.admin(t), http.MethodGet, s.url+"/api/admin/status", "")
	if code != http.StatusOK || strings.TrimSpace(body) != `{"towns":0}` {
		t.Errorf("status without a list of towns: %d %s, want 200 and none", code, body)
	}
}

func TestAdminLogout_EndsTheSession(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	admin, thief := s.admin(t), client(t)

	site, err := url.Parse(s.url)
	if err != nil {
		t.Fatal(err)
	}

	thief.Jar.SetCookies(site, admin.Jar.Cookies(site))

	if status, _ := call(t, thief, http.MethodGet, s.url+"/api/admin/me", ""); status != http.StatusNoContent {
		t.Fatalf("with a copy of the cookie: %d, want 204", status)
	}

	if status, _ := call(t, admin, http.MethodPost, s.url+"/api/admin/logout", ""); status != http.StatusNoContent {
		t.Fatalf("logout: %d, want 204", status)
	}

	if status, _ := call(t, thief, http.MethodGet, s.url+"/api/admin/me", ""); status != http.StatusUnauthorized {
		t.Errorf("with a copy of the cookie, once logged out: %d, want 401", status)
	}
}

func TestOrigin(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	admin := s.admin(t)

	tests := []struct {
		name     string
		method   string
		origin   string
		expected int
	}{
		{name: "change from its own page", method: http.MethodDelete, origin: s.url, expected: http.StatusOK},
		{name: "change from another site", method: http.MethodDelete, origin: "https://elsewhere.example", expected: http.StatusForbidden},
		{name: "read from another site", method: http.MethodGet, origin: "https://elsewhere.example", expected: http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			req, err := http.NewRequestWithContext(t.Context(), tt.method, s.url+"/api/admin/memories", nil)
			if err != nil {
				t.Fatal(err)
			}

			req.Header.Set("Origin", tt.origin)

			res, err := admin.Do(req)
			if err != nil {
				t.Fatal(err)
			}

			if err := res.Body.Close(); err != nil {
				t.Fatal(err)
			}

			if res.StatusCode != tt.expected {
				t.Errorf("%d, want %d", res.StatusCode, tt.expected)
			}
		})
	}
}

func TestLimit(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	admin := s.admin(t)

	const path = "/api/admin/mail/test"

	// One more than mailLimiter allows.
	for range 20 {
		if status, _ := call(t, admin, http.MethodPost, s.url+path, `{"to":"nope"}`); status != http.StatusBadRequest {
			t.Fatalf("within the limit: %d, want 400", status)
		}
	}

	status, body := call(t, admin, http.MethodPost, s.url+path, `{"to":"nope"}`)
	if status != http.StatusTooManyRequests || !strings.Contains(body, apierr.TooManyRequests) {
		t.Errorf("past the limit: %d %s, want 429", status, body)
	}

	if status, _ := call(t, admin, http.MethodGet, s.url+"/api/admin/me", ""); status != http.StatusNoContent {
		t.Errorf("another route: %d, want it untouched", status)
	}
}

func TestAdminLogin_TooManyTries(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)

	for range 5 {
		call(t, client(t), http.MethodPost, s.url+"/api/admin/login", `{"password":"nope"}`)
	}

	status, body := call(t, client(t), http.MethodPost, s.url+"/api/admin/login", `{"password":"`+adminPassword+`"}`)
	if status != http.StatusTooManyRequests || !strings.Contains(body, apierr.AdminTooManyTries) {
		t.Errorf("after 5 wrong tries: %d %s, want 429", status, body)
	}
}
