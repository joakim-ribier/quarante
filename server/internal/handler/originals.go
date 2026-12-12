package handler

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/gift"
)

// The originals, for the admin: every photo shown and whether its original
// is kept, one given back to a photo sent before, all of them in a zip.

// libraryPhoto is a photo shown, wherever it shows.
type libraryPhoto struct {
	ID  string `json:"id"`
	URL string `json:"url"`
	// Uses say where it shows: "case", "reply" (with n) or "memory".
	Uses []libraryUse `json:"uses"`
	// Source is its original's SHA-256 when known without it.
	Source      string `json:"source,omitempty"`
	HasOriginal bool   `json:"hasOriginal"`
}

type libraryUse struct {
	Kind gift.UseKind `json:"kind"`
	N    int          `json:"n,omitempty"`
}

func (h *Handler) listLibrary(w http.ResponseWriter, _ *http.Request) {
	photos := h.gifts.Library()

	out := make([]libraryPhoto, 0, len(photos))
	for _, p := range photos {
		uses := make([]libraryUse, 0, len(p.Uses))
		for _, u := range p.Uses {
			uses = append(uses, libraryUse{Kind: u.Kind, N: u.N})
		}

		out = append(out, libraryPhoto{
			ID:          p.ID,
			URL:         adminPrefix + "/library/" + p.ID,
			Uses:        uses,
			Source:      p.Source,
			HasOriginal: p.HasOriginal,
		})
	}

	h.writeJSON(w, http.StatusOK, out)
}

func (h *Handler) libraryFile(w http.ResponseWriter, r *http.Request) {
	f, err := h.gifts.LibraryFile(chi.URLParam(r, "id"))
	h.servePhoto(w, r, f, err)
}

func (h *Handler) attachOriginal(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, gift.MaxOriginalBytes+multipartOverhead)

	original, ok := h.readFile(w, r, "original", gift.MaxOriginalBytes)
	if !ok {
		return
	}

	if original == nil {
		writeCode(w, http.StatusBadRequest, apierr.OriginalMissing)
		return
	}

	if err := h.gifts.AttachOriginal(chi.URLParam(r, "id"), original); err != nil {
		h.writeError(w, r, err)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

// downloadOriginals sends the zip as it is written: once started, a
// failure can only cut it short, and is logged. It may take longer than
// the server's write timeout: it has none.
func (h *Handler) downloadOriginals(w http.ResponseWriter, r *http.Request) {
	if err := http.NewResponseController(w).SetWriteDeadline(time.Time{}); err != nil {
		h.log.Warn("originals zip keeps the write timeout", "error", err)
	}

	w.Header().Set("Content-Type", "application/zip")
	w.Header().Set("Content-Disposition", `attachment; filename="quarante-originals.zip"`)

	if err := h.gifts.WriteOriginals(w); err != nil {
		h.log.Error("originals zip cut short", "path", r.URL.Path, "error", err)
	}
}
