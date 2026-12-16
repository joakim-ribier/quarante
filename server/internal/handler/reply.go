package handler

import (
	"context"
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// The visitor's reply to an open case: her heart and word, her photo of
// the moment, framed by her. Each answers the case whole, as opening it does.

func (h *Handler) putReply(w http.ResponseWriter, r *http.Request) {
	var in replyInput
	if !readJSON(w, r, &in) {
		return
	}

	c, err := h.gifts.SetReply(caseNumber(r), gift.ReplyInput{Heart: in.Heart, Word: in.Word})
	h.answerVisitorCase(w, r, c, err)
}

func (h *Handler) addReplyPhoto(w http.ResponseWriter, r *http.Request) {
	up, ok := h.readUpload(w, r)
	if !ok {
		return
	}

	// A wrong position only loses the town: her photo goes in all the same.
	meta, err := photoMeta(r)
	if err != nil {
		meta.Position = nil
	}

	c, err := h.gifts.AddReplyPhoto(caseNumber(r), up, meta)
	h.answerVisitorCase(w, r, c, err)
}

func (h *Handler) setReplyPhotoCrop(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Crop store.Crop `json:"crop"`
	}
	if !readJSON(w, r, &in) {
		return
	}

	c, err := h.gifts.SetReplyPhotoCrop(caseNumber(r), chi.URLParam(r, "id"), in.Crop)
	h.answerVisitorCase(w, r, c, err)
}

func (h *Handler) deleteReplyPhoto(w http.ResponseWriter, r *http.Request) {
	c, err := h.gifts.DeleteReplyPhoto(caseNumber(r), chi.URLParam(r, "id"))
	h.answerVisitorCase(w, r, c, err)
}

func (h *Handler) visitorReplyPhoto(w http.ResponseWriter, r *http.Request) {
	f, err := h.gifts.VisitorReplyPhoto(caseNumber(r), chi.URLParam(r, "id"))
	h.servePhoto(w, r, f, err)
}

func (h *Handler) adminReplyPhoto(w http.ResponseWriter, r *http.Request) {
	f, err := h.gifts.ReplyPhoto(caseNumber(r), chi.URLParam(r, "id"))
	h.servePhoto(w, r, f, err)
}

// makeSouvenir keeps the picture she made of the case, then mails it to
// her: a mail that fails is logged, her souvenir is kept all the same.
func (h *Handler) makeSouvenir(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, gift.MaxPhotoBytes+multipartOverhead)

	picture, ok := h.readFile(w, r, "souvenir", gift.MaxPhotoBytes)
	if !ok || picture == nil {
		if ok {
			writeCode(w, http.StatusBadRequest, apierr.ImageMissing)
		}

		return
	}

	// What it was drawn from, beside it: kept to draw it again some day.
	var recipe *gift.RecipeIn
	if raw := r.FormValue("recipe"); raw != "" {
		recipe = &gift.RecipeIn{}
		if err := json.Unmarshal([]byte(raw), recipe); err != nil {
			writeCode(w, http.StatusBadRequest, apierr.RecipeInvalid)
			return
		}
	}

	n := caseNumber(r)

	c, err := h.gifts.MakeSouvenir(n, picture, recipe)
	if err == nil && h.reminder != nil {
		// Sent even if she leaves the page meanwhile.
		made := c.Content.Reply.Souvenir.At
		if err := h.reminder.SendSouvenir(context.WithoutCancel(r.Context()), n, picture, made); err != nil {
			h.log.Warn("souvenir not mailed", "case", n, "error", err)
		}
	}

	h.answerVisitorCase(w, r, c, err)
}

func (h *Handler) visitorSouvenir(size gift.Size) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		f, err := h.gifts.VisitorSouvenir(caseNumber(r), size)
		h.servePhoto(w, r, f, err)
	}
}

func (h *Handler) adminSouvenir(size gift.Size) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		f, err := h.gifts.Souvenir(caseNumber(r), size)
		h.servePhoto(w, r, f, err)
	}
}

// answerVisitorCase answers with the case, or the error.
func (h *Handler) answerVisitorCase(w http.ResponseWriter, r *http.Request, c gift.VisitorCase, err error) {
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeJSON(w, http.StatusOK, toCaseDetail(c))
}
