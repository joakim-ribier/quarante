package handler

import (
	"net/http"
	"strings"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/auth"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

func (h *Handler) adminLogin(w http.ResponseWriter, r *http.Request) {
	ip, now := auth.ClientIP(r), h.now()
	if !h.adminLimiter.Allowed(ip, now) {
		writeCode(w, http.StatusTooManyRequests, apierr.AdminTooManyTries)
		return
	}

	var body struct {
		Password string `json:"password"`
	}
	if !readJSON(w, r, &body) {
		return
	}

	if !auth.IsPassword(h.passwordHash, body.Password) {
		h.adminLimiter.Fail(ip, now)
		writeCode(w, http.StatusUnauthorized, apierr.PasswordWrong)

		return
	}

	h.adminLimiter.Reset(ip)

	token, err := h.sessions.Open()
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.signer.SetAdmin(w, token)
	w.WriteHeader(http.StatusNoContent)
}

// adminLogout ends the session on the server too: a copy of its cookie opens
// nothing any more.
func (h *Handler) adminLogout(w http.ResponseWriter, r *http.Request) {
	h.signer.ClearAdmin(w)

	if err := h.sessions.Close(auth.AdminToken(r)); err != nil {
		h.writeError(w, r, err)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

// adminMe answers 204 to a logged-in admin (requireAdmin did the check).
func (*Handler) adminMe(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusNoContent)
}

// adminStatus says what this installation has.
func (h *Handler) adminStatus(w http.ResponseWriter, _ *http.Request) {
	h.writeJSON(w, http.StatusOK, status{Towns: h.gifts.Towns()})
}

// adminCalendar gives her calendar as she sees it, for the preview: its
// photos' links are the admin's.
func (h *Handler) adminCalendar(w http.ResponseWriter, _ *http.Request) {
	h.writeJSON(w, http.StatusOK, toCalendarPage(h.gifts.Calendar(), adminPrefix))
}

func (h *Handler) getSettings(w http.ResponseWriter, _ *http.Request) {
	h.writeJSON(w, http.StatusOK, h.gifts.Settings())
}

func (h *Handler) putSettings(w http.ResponseWriter, r *http.Request) {
	var in store.Settings
	if !readJSON(w, r, &in) {
		return
	}

	saved, err := h.gifts.UpdateSettings(in)
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeJSON(w, http.StatusOK, saved)
}

// visitorLink answers the visitor's secret link, to send by text message.
func (h *Handler) visitorLink(w http.ResponseWriter, r *http.Request) {
	h.writeJSON(w, http.StatusOK, map[string]string{"url": h.linkOf(r, h.gifts.VisitorToken())})
}

// renewVisitorLink replaces the visitor's link (the old one stops working) and
// answers the new one.
func (h *Handler) renewVisitorLink(w http.ResponseWriter, r *http.Request) {
	token, err := h.gifts.RenewVisitorToken()
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeJSON(w, http.StatusOK, map[string]string{"url": h.linkOf(r, token)})
}

// linkOf is the visitor's link with token, on the site's address.
func (h *Handler) linkOf(r *http.Request, token string) string {
	base := h.publicURL
	if base == "" {
		scheme := "http"
		if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
			scheme = "https"
		}

		base = scheme + "://" + r.Host
	}

	return strings.TrimSuffix(base, "/") + "/?k=" + token
}

func (h *Handler) listCases(w http.ResponseWriter, _ *http.Request) {
	h.writeCases(w, h.gifts.Cases())
}

// insertCase empties a case for a new gift, the next ones moving one case on,
// and answers them all.
func (h *Handler) insertCase(w http.ResponseWriter, r *http.Request) {
	cases, err := h.gifts.InsertCase(caseNumber(r))
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeCases(w, cases)
}

// removeCase takes out an empty case, the next ones moving one case back,
// and answers them all.
func (h *Handler) removeCase(w http.ResponseWriter, r *http.Request) {
	cases, err := h.gifts.RemoveCase(caseNumber(r))
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeCases(w, cases)
}

// swapGifts exchanges the gifts of two cases, and answers them all.
func (h *Handler) swapGifts(w http.ResponseWriter, r *http.Request) {
	var in swapInput
	if !readJSON(w, r, &in) {
		return
	}

	cases, err := h.gifts.SwapGifts(caseNumber(r), in.With)
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeCases(w, cases)
}

func (h *Handler) writeCases(w http.ResponseWriter, cases []gift.AdminCase) {
	out := make([]adminCase, 0, len(cases))
	for _, c := range cases {
		out = append(out, toAdminCase(c))
	}

	h.writeJSON(w, http.StatusOK, out)
}

// answerCase answers the case a service call returned, or its error.
func (h *Handler) answerCase(w http.ResponseWriter, r *http.Request, c gift.AdminCase, err error) {
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeJSON(w, http.StatusOK, toAdminCase(c))
}

func (h *Handler) getCase(w http.ResponseWriter, r *http.Request) {
	c, err := h.gifts.Case(caseNumber(r))
	h.answerCase(w, r, c, err)
}

func (h *Handler) putCase(w http.ResponseWriter, r *http.Request) {
	var in caseInput
	if !readJSON(w, r, &in) {
		return
	}

	c, err := h.gifts.UpdateCase(caseNumber(r), gift.CaseInput{
		Date:    in.Date,
		Time:    in.Time,
		GiftDay: in.GiftDay,
		Title:   in.Title,
		Message: in.Message,
		Kind:    in.Kind,
	})
	h.answerCase(w, r, c, err)
}

// resetCase empties a case, photo file included.
func (h *Handler) resetCase(w http.ResponseWriter, r *http.Request) {
	c, err := h.gifts.ResetCase(caseNumber(r))
	h.answerCase(w, r, c, err)
}

func (h *Handler) activate(w http.ResponseWriter, r *http.Request) {
	c, err := h.gifts.Activate(caseNumber(r))
	h.answerCase(w, r, c, err)
}

func (h *Handler) deactivate(w http.ResponseWriter, r *http.Request) {
	c, err := h.gifts.Deactivate(caseNumber(r))
	h.answerCase(w, r, c, err)
}

func (h *Handler) forgetOpening(w http.ResponseWriter, r *http.Request) {
	c, err := h.gifts.ForgetOpening(caseNumber(r))
	h.answerCase(w, r, c, err)
}
