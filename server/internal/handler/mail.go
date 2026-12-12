package handler

import (
	"context"
	"net/http"
	"net/mail"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/reminder"
)

// mailSettings is where her mails go, the sender's name they show, and
// whether the server can send them at all (QUARANTE_SMTP_*).
type mailSettings struct {
	To      string `json:"to"`
	From    string `json:"from"`
	CanSend bool   `json:"canSend"`
}

func (h *Handler) mailSettings() mailSettings {
	return mailSettings{To: h.gifts.MailTo(), From: reminder.Sender(h.gifts), CanSend: h.reminder != nil}
}

func (h *Handler) getMail(w http.ResponseWriter, _ *http.Request) {
	h.writeJSON(w, http.StatusOK, h.mailSettings())
}

func (h *Handler) putMail(w http.ResponseWriter, r *http.Request) {
	var in struct {
		To string `json:"to"`
	}
	if !readJSON(w, r, &in) {
		return
	}

	if _, err := h.gifts.SetMailTo(in.To); err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeJSON(w, http.StatusOK, h.mailSettings())
}

func (h *Handler) putMailFrom(w http.ResponseWriter, r *http.Request) {
	var in struct {
		From string `json:"from"`
	}
	if !readJSON(w, r, &in) {
		return
	}

	if _, err := h.gifts.SetMailFrom(in.From); err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeJSON(w, http.StatusOK, h.mailSettings())
}

// testMail sends the reminder of case 1, marked as a test, to the address
// given, to see it arrive.
func (h *Handler) testMail(w http.ResponseWriter, r *http.Request) {
	var in struct {
		To string `json:"to"`
	}
	if !readJSON(w, r, &in) {
		return
	}

	to, ok := testAddress(w, in.To)
	if !ok {
		return
	}

	h.sendMail(w, r, func(ctx context.Context) error { return h.reminder.SendTest(ctx, to) })
}

// testSouvenir sends a souvenir of case 1 drawn by the admin page, as she
// would make it, marked as a test, to the address given.
func (h *Handler) testSouvenir(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, gift.MaxPhotoBytes+multipartOverhead)

	picture, ok := h.readFile(w, r, "souvenir", gift.MaxPhotoBytes)
	if !ok || picture == nil {
		if ok {
			writeCode(w, http.StatusBadRequest, apierr.ImageMissing)
		}

		return
	}

	to, ok := testAddress(w, r.FormValue("to"))
	if !ok {
		return
	}

	h.sendMail(w, r, func(ctx context.Context) error { return h.reminder.SendTestSouvenir(ctx, to, 1, picture) })
}

// testAddress is the address a test goes to; if it is not one, it has
// answered.
func testAddress(w http.ResponseWriter, s string) (string, bool) {
	to, err := mail.ParseAddress(s)
	if err != nil {
		writeCode(w, http.StatusBadRequest, apierr.TestAddressInvalid)
		return "", false
	}

	return to.Address, true
}

// resendReminder mails her the reminder of a case again.
func (h *Handler) resendReminder(w http.ResponseWriter, r *http.Request) {
	n := caseNumber(r)

	if err := h.gifts.CheckReminder(n); err != nil {
		h.writeError(w, r, err)
		return
	}

	h.sendMail(w, r, func(ctx context.Context) error { return h.reminder.SendReminder(ctx, n) })
}

// resendSouvenir mails her the souvenir of a case again, as she made it.
func (h *Handler) resendSouvenir(w http.ResponseWriter, r *http.Request) {
	n := caseNumber(r)

	picture, made, err := h.gifts.KeptSouvenir(n)
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.sendMail(w, r, func(ctx context.Context) error { return h.reminder.SendSouvenir(ctx, n, picture, made) })
}

// sendMail sends a mail with send, once the server can.
func (h *Handler) sendMail(w http.ResponseWriter, r *http.Request, send func(ctx context.Context) error) {
	if h.reminder == nil {
		writeCode(w, http.StatusConflict, apierr.MailDisabled)
		return
	}

	err := send(r.Context())
	if err == nil {
		w.WriteHeader(http.StatusNoContent)
		return
	}

	if _, isInput := isInputError(err); isInput {
		h.writeError(w, r, err)
		return
	}

	h.log.Error("mail not sent", "method", r.Method, "path", r.URL.Path, "error", err)
	writeCode(w, http.StatusInternalServerError, apierr.MailNotSent)
}
