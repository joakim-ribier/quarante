package handler

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"golang.org/x/crypto/bcrypt"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/auth"
	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/session"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

const adminPassword = "pw"

// testServer is the API over a calendar where case 1 is ready, case 2
// activated but not due, and case 3 due but not activated.
type testServer struct {
	url    string
	token  string
	routes http.Handler
}

func newTestServer(t *testing.T) testServer {
	t.Helper()
	dir := t.TempDir()

	st, err := store.Open(filepath.Join(dir, "data.json"))
	if err != nil {
		t.Fatal(err)
	}

	err = st.Update(func(d *store.Data) error {
		fill := func(n int, date, title string, active bool) {
			c := d.Case(n)
			c.Date, c.Title, c.Message, c.Active = date, title, "MSG-"+title, active
		}
		fill(1, "2027-01-16", "SECRET-ONE", true)
		fill(2, "2027-03-01", "SECRET-TWO", true)
		fill(3, "2027-01-20", "SECRET-THREE", false)

		return nil
	})
	if err != nil {
		t.Fatal(err)
	}

	folders := gift.Folders{Photos: filepath.Join(dir, "photos"), Originals: filepath.Join(dir, "originals"), Thumbs: filepath.Join(dir, "cache", "thumbs")}
	for _, f := range []string{folders.Photos, folders.Originals} {
		if err := os.Mkdir(f, 0o700); err != nil {
			t.Fatal(err)
		}
	}

	now := func() time.Time { return time.Date(2027, time.February, 1, 12, 0, 0, 0, calendar.Location) }
	log := slog.New(slog.DiscardHandler)

	gifts, err := gift.New(st, folders, nil, now, log)
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() {
		if err := gifts.Close(); err != nil {
			t.Error(err)
		}
	})

	hash, err := bcrypt.GenerateFromPassword([]byte(adminPassword), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}

	routes := New(Config{
		Gifts:             gifts,
		Signer:            auth.Signer{Secret: []byte(st.Get().Secret)},
		Sessions:          session.New(st, now, auth.AdminMaxAge),
		AdminPasswordHash: string(hash),
		Now:               now,
		Log:               log,
	}).Routes()
	srv := httptest.NewServer(routes)
	t.Cleanup(srv.Close)

	return testServer{url: srv.URL, token: gifts.VisitorToken(), routes: routes}
}

// client returns an HTTP client with its own cookies.
func client(t *testing.T) *http.Client {
	t.Helper()

	jar, err := cookiejar.New(nil)
	if err != nil {
		t.Fatal(err)
	}

	return &http.Client{Jar: jar}
}

// call sends a request and returns the status and the body.
func call(t *testing.T, c *http.Client, method, url, body string) (int, string) {
	t.Helper()

	req, err := http.NewRequestWithContext(t.Context(), method, url, strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}

	req.Header.Set("Content-Type", "application/json")

	res, err := c.Do(req)
	if err != nil {
		t.Fatal(err)
	}

	b, err := io.ReadAll(res.Body)
	if err != nil {
		t.Fatal(err)
	}

	if err := res.Body.Close(); err != nil {
		t.Fatal(err)
	}

	return res.StatusCode, string(b)
}

// settingsBody is the settings as the admin page sends them, with this
// background and language.
func settingsBody(background, lang string) string {
	return `{"recipient":"L","sender":"J","subtitle":"","note":"","signature":"","initials":"JR","startDate":"2026-12-20",` +
		`"openTime":"09:00","accent":"#c4402f","background":"` + background + `","lang":"` + lang + `"}`
}

func (s testServer) visitor(t *testing.T) *http.Client {
	t.Helper()

	c := client(t)
	if status, _ := call(t, c, http.MethodPost, s.url+"/api/visitor/login", `{"token":"`+s.token+`"}`); status != http.StatusNoContent {
		t.Fatalf("visitor login: %d", status)
	}

	return c
}

func (s testServer) admin(t *testing.T) *http.Client {
	t.Helper()

	c := client(t)
	if status, _ := call(t, c, http.MethodPost, s.url+"/api/admin/login", `{"password":"`+adminPassword+`"}`); status != http.StatusNoContent {
		t.Fatalf("admin login: %d", status)
	}

	return c
}

func TestVisitor_NoLeak(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	visitor := s.visitor(t)

	_, body := call(t, visitor, http.MethodGet, s.url+"/api/calendar", "")
	if strings.Contains(body, "SECRET") || strings.Contains(body, "MSG") {
		t.Fatalf("calendar leaks content: %s", body)
	}

	for _, n := range []string{"2", "3", "41", "x"} {
		status, body := call(t, visitor, http.MethodPost, s.url+"/api/cases/"+n+"/open", "")
		if status != http.StatusNotFound || strings.Contains(body, "SECRET") {
			t.Errorf("open %s: %d %s", n, status, body)
		}
	}

	if status, _ := call(t, visitor, http.MethodGet, s.url+"/api/photos/2", ""); status != http.StatusNotFound {
		t.Errorf("photo of a locked case: %d, want 404", status)
	}
}

func TestStatusCodes(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	visitor, admin, anonymous := s.visitor(t), s.admin(t), client(t)

	tests := []struct {
		name     string
		client   *http.Client
		method   string
		path     string
		body     string
		expected int
		code     string // the error's, when one is expected
	}{
		{name: "her calendar for the admin", client: admin, method: http.MethodGet, path: "/api/admin/calendar", expected: http.StatusOK},
		{name: "admin calendar as visitor", client: visitor, method: http.MethodGet, path: "/api/admin/calendar", expected: http.StatusUnauthorized, code: apierr.LoginRequired},
		{name: "calendar without cookie", client: anonymous, method: http.MethodGet, path: "/api/calendar", expected: http.StatusUnauthorized, code: apierr.LinkInvalid},
		{name: "visitor login with a wrong token", client: anonymous, method: http.MethodPost, path: "/api/visitor/login", body: `{"token":"nope"}`, expected: http.StatusUnauthorized, code: apierr.LinkInvalid},
		{name: "admin route as visitor", client: visitor, method: http.MethodGet, path: "/api/admin/cases", expected: http.StatusUnauthorized, code: apierr.LoginRequired},
		{name: "admin login with a wrong password", client: anonymous, method: http.MethodPost, path: "/api/admin/login", body: `{"password":"nope"}`, expected: http.StatusUnauthorized, code: apierr.PasswordWrong},
		{name: "open a ready case", client: visitor, method: http.MethodPost, path: "/api/cases/1/open", expected: http.StatusOK},
		{name: "unknown json field", client: admin, method: http.MethodPut, path: "/api/admin/cases/4", body: `{"oops":1}`, expected: http.StatusBadRequest, code: apierr.BadRequest},
		{name: "malformed date", client: admin, method: http.MethodPut, path: "/api/admin/cases/4", body: `{"date":"demain","title":"","message":"","kind":""}`, expected: http.StatusBadRequest, code: apierr.DateInvalid},
		{name: "malformed gift day", client: admin, method: http.MethodPut, path: "/api/admin/cases/4", body: `{"date":"","giftDay":"demain","title":"","message":"","kind":""}`, expected: http.StatusBadRequest, code: apierr.DateInvalid},
		{name: "activate an empty case", client: admin, method: http.MethodPost, path: "/api/admin/cases/4/activate", expected: http.StatusConflict, code: apierr.TitleRequiredToActivate},
		{name: "swap with an activated case", client: admin, method: http.MethodPost, path: "/api/admin/cases/3/swap", body: `{"with":1}`, expected: http.StatusConflict, code: apierr.CaseNotMovable},
		{name: "swap a case with itself", client: admin, method: http.MethodPost, path: "/api/admin/cases/3/swap", body: `{"with":3}`, expected: http.StatusBadRequest, code: apierr.CaseSame},
		{name: "swap with no case", client: admin, method: http.MethodPost, path: "/api/admin/cases/3/swap", body: `{}`, expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "insert at an empty case", client: admin, method: http.MethodPost, path: "/api/admin/cases/40/insert", expected: http.StatusOK},
		{name: "insert at no case", client: admin, method: http.MethodPost, path: "/api/admin/cases/41/insert", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "remove a case with nothing after", client: admin, method: http.MethodPost, path: "/api/admin/cases/40/remove", expected: http.StatusConflict, code: apierr.RemoveNothingAfter},
		{name: "remove at no case", client: admin, method: http.MethodPost, path: "/api/admin/cases/41/remove", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "remove as visitor", client: visitor, method: http.MethodPost, path: "/api/admin/cases/40/remove", expected: http.StatusUnauthorized, code: apierr.LoginRequired},
		{name: "insert as visitor", client: visitor, method: http.MethodPost, path: "/api/admin/cases/40/insert", expected: http.StatusUnauthorized, code: apierr.LoginRequired},
		{name: "case out of range", client: admin, method: http.MethodGet, path: "/api/admin/cases/41", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "list cases", client: admin, method: http.MethodGet, path: "/api/admin/cases", expected: http.StatusOK},
		{name: "list memories", client: admin, method: http.MethodGet, path: "/api/admin/memories", expected: http.StatusOK},
		{name: "memory without cookie", client: anonymous, method: http.MethodGet, path: "/api/memories/x", expected: http.StatusUnauthorized, code: apierr.LinkInvalid},
		{name: "unknown memory", client: visitor, method: http.MethodGet, path: "/api/memories/x", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "unknown memory's thumbnail", client: visitor, method: http.MethodGet, path: "/api/memories/x/thumb", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "unknown memory's thumbnail, for the admin", client: admin, method: http.MethodGet, path: "/api/admin/memories/x/thumb", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "update unknown memory", client: admin, method: http.MethodPut, path: "/api/admin/memories/x", body: `{"crop":{"x":0,"y":0,"zoom":1,"rotation":0},"title":"","when":""}`, expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "clear memories", client: admin, method: http.MethodDelete, path: "/api/admin/memories", expected: http.StatusOK},
		{name: "clear memories as visitor", client: visitor, method: http.MethodDelete, path: "/api/admin/memories", expected: http.StatusUnauthorized, code: apierr.LoginRequired},
		{name: "delete unknown memory", client: admin, method: http.MethodDelete, path: "/api/admin/memories/x", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "list photos", client: admin, method: http.MethodGet, path: "/api/admin/library", expected: http.StatusOK},
		{name: "list photos as visitor", client: visitor, method: http.MethodGet, path: "/api/admin/library", expected: http.StatusUnauthorized, code: apierr.LoginRequired},
		{name: "unknown photo", client: admin, method: http.MethodGet, path: "/api/admin/library/x", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "original without file", client: admin, method: http.MethodPost, path: "/api/admin/library/x/original", expected: http.StatusBadRequest, code: apierr.UploadInvalid},
		{name: "originals zip", client: admin, method: http.MethodGet, path: "/api/admin/originals.zip", expected: http.StatusOK},
		{name: "originals zip as visitor", client: visitor, method: http.MethodGet, path: "/api/admin/originals.zip", expected: http.StatusUnauthorized, code: apierr.LoginRequired},
		{name: "souvenir without its picture", client: visitor, method: http.MethodPost, path: "/api/cases/1/souvenir", expected: http.StatusBadRequest, code: apierr.UploadInvalid},
		{name: "souvenir not made", client: visitor, method: http.MethodGet, path: "/api/souvenirs/1", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "souvenir not made, for the admin", client: admin, method: http.MethodGet, path: "/api/admin/souvenirs/1", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "souvenir's thumbnail not made", client: visitor, method: http.MethodGet, path: "/api/souvenirs/1/thumb", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "souvenir's thumbnail not made, for the admin", client: admin, method: http.MethodGet, path: "/api/admin/souvenirs/1/thumb", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "sender's name on two lines", client: admin, method: http.MethodPut, path: "/api/admin/mail/from", body: `{"from":"a\nb"}`, expected: http.StatusBadRequest, code: apierr.SenderNameInvalid},
		{name: "sender's name", client: admin, method: http.MethodPut, path: "/api/admin/mail/from", body: `{"from":"Le facteur"}`, expected: http.StatusOK},
		{name: "test mail to a bad address", client: admin, method: http.MethodPost, path: "/api/admin/mail/test", body: `{"to":"nope"}`, expected: http.StatusBadRequest, code: apierr.TestAddressInvalid},
		{name: "test souvenir without its picture", client: admin, method: http.MethodPost, path: "/api/admin/mail/test/souvenir", expected: http.StatusBadRequest, code: apierr.UploadInvalid},
		{name: "reminder again of a locked case", client: admin, method: http.MethodPost, path: "/api/admin/cases/2/mail/reminder", expected: http.StatusConflict, code: apierr.CaseNotReady},
		{name: "souvenir again, none made", client: admin, method: http.MethodPost, path: "/api/admin/cases/1/mail/souvenir", expected: http.StatusNotFound, code: apierr.NotFound},
		{name: "souvenir again as visitor", client: visitor, method: http.MethodPost, path: "/api/admin/cases/1/mail/souvenir", expected: http.StatusUnauthorized, code: apierr.LoginRequired},
		{name: "souvenir without cookie", client: anonymous, method: http.MethodGet, path: "/api/souvenirs/1", expected: http.StatusUnauthorized, code: apierr.LinkInvalid},
		{name: "background out of the list", client: admin, method: http.MethodPut, path: "/api/admin/settings", body: settingsBody("wall", "fr"), expected: http.StatusBadRequest, code: apierr.BackgroundInvalid},
		{name: "language out of the list", client: admin, method: http.MethodPut, path: "/api/admin/settings", body: settingsBody("paper", "de"), expected: http.StatusBadRequest, code: apierr.LangInvalid},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			status, body := call(t, tt.client, tt.method, s.url+tt.path, tt.body)
			if status != tt.expected {
				t.Errorf("%s %s: got %d (%s), want %d", tt.method, tt.path, status, body, tt.expected)
			}

			var f failure
			if tt.code != "" && (json.Unmarshal([]byte(body), &f) != nil || f.Error != tt.code) {
				t.Errorf("%s %s: got %s, want the error %s", tt.method, tt.path, body, tt.code)
			}
		})
	}
}

func TestRenewVisitorLink(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	visitor, admin := s.visitor(t), s.admin(t)

	status, body := call(t, admin, http.MethodPost, s.url+"/api/admin/link", "")
	if status != http.StatusOK || strings.Contains(body, s.token) || !strings.Contains(body, "/?k=") {
		t.Fatalf("renew: %d %s", status, body)
	}

	// The session the old link opened has ended, and the old link opens nothing.
	if status, _ := call(t, visitor, http.MethodGet, s.url+"/api/calendar", ""); status != http.StatusUnauthorized {
		t.Errorf("calendar with the old link's session: %d, want 401", status)
	}

	if status, _ := call(t, client(t), http.MethodPost, s.url+"/api/visitor/login", `{"token":"`+s.token+`"}`); status != http.StatusUnauthorized {
		t.Errorf("login with the old token: %d, want 401", status)
	}

	token := body[strings.Index(body, "/?k=")+len("/?k=") : strings.LastIndex(body, `"`)]
	if status, _ := call(t, client(t), http.MethodPost, s.url+"/api/visitor/login", `{"token":"`+token+`"}`); status != http.StatusNoContent {
		t.Errorf("login with the new token: %d, want 204", status)
	}

	if status, _ := call(t, visitor, http.MethodPost, s.url+"/api/admin/link", ""); status != http.StatusUnauthorized {
		t.Errorf("renew as visitor: %d, want 401", status)
	}
}

func TestMailSender_FollowsHerLanguage(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	admin := s.admin(t)

	if _, body := call(t, admin, http.MethodGet, s.url+"/api/admin/mail", ""); !strings.Contains(body, `"from":"Ton calendrier des 40 ans"`) {
		t.Errorf("mail settings in French: %s", body)
	}

	if status, body := call(t, admin, http.MethodPut, s.url+"/api/admin/settings", settingsBody("paper", "en")); status != http.StatusOK {
		t.Fatalf("settings in English: %d %s", status, body)
	}

	if _, body := call(t, admin, http.MethodGet, s.url+"/api/admin/mail", ""); !strings.Contains(body, `"from":"Your 40th birthday calendar"`) {
		t.Errorf("mail settings in English: %s", body)
	}
}
