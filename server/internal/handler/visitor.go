package handler

import (
	"net/http"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/auth"
)

func (h *Handler) visitorLogin(w http.ResponseWriter, r *http.Request) {
	ip, now := auth.ClientIP(r), h.now()
	if !h.visitorLimiter.Allowed(ip, now) {
		writeCode(w, http.StatusTooManyRequests, apierr.VisitorTooManyTries)
		return
	}

	var body struct {
		Token string `json:"token"`
	}
	if !readJSON(w, r, &body) {
		return
	}

	token := h.gifts.VisitorToken()
	if !auth.Equal(body.Token, token) {
		h.visitorLimiter.Fail(ip, now)
		writeCode(w, http.StatusUnauthorized, apierr.LinkInvalid)

		return
	}

	h.visitorLimiter.Reset(ip)
	h.signer.SetVisitor(w, token)
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) calendar(w http.ResponseWriter, _ *http.Request) {
	h.writeJSON(w, http.StatusOK, toCalendarPage(h.gifts.Calendar(), visitorPrefix))
}

// openCase opens a ready case (the first time is recorded) or reopens an
// open one. A locked case answers 404, like one that does not exist.
func (h *Handler) openCase(w http.ResponseWriter, r *http.Request) {
	c, err := h.gifts.Open(caseNumber(r))
	h.answerVisitorCase(w, r, c, err)
}
