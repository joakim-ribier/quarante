package handler

import (
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/gift"
)

// The photos of the collage background.

func (h *Handler) listMemories(w http.ResponseWriter, _ *http.Request) {
	h.writeJSON(w, http.StatusOK, toMemories(h.gifts.Memories()))
}

// answerMemories answers the memories a service call returned, or its error.
func (h *Handler) answerMemories(w http.ResponseWriter, r *http.Request, memories []gift.MemoryView, err error) {
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeJSON(w, http.StatusOK, toMemories(memories))
}

func (h *Handler) addMemory(w http.ResponseWriter, r *http.Request) {
	up, ok := h.readUpload(w, r)
	if !ok {
		return
	}

	meta, err := photoMeta(r)
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	memories, err := h.gifts.AddMemory(up, meta)
	h.answerMemories(w, r, memories, err)
}

// photoMeta reads when and where an uploaded photo was taken, and its
// fingerprint: what the browser read on it before it shrank it.
func photoMeta(r *http.Request) (gift.MemoryMeta, error) {
	meta := gift.MemoryMeta{TakenAt: r.FormValue("takenAt"), Source: r.FormValue("source")}
	if lat, lon := r.FormValue("lat"), r.FormValue("lon"); lat != "" || lon != "" {
		p, err := parsePosition(lat, lon)
		if err != nil {
			return meta, err
		}

		meta.Position = &p
	}

	return meta, nil
}

func (h *Handler) clearMemories(w http.ResponseWriter, r *http.Request) {
	if err := h.gifts.ClearMemories(); err != nil {
		h.writeError(w, r, err)
		return
	}

	h.writeJSON(w, http.StatusOK, []memory{})
}

func (h *Handler) updateMemory(w http.ResponseWriter, r *http.Request) {
	var in memoryInput
	if !readJSON(w, r, &in) {
		return
	}

	memories, err := h.gifts.UpdateMemory(chi.URLParam(r, "id"), gift.MemoryInput{Crop: in.Crop, Title: in.Title, When: in.When})
	h.answerMemories(w, r, memories, err)
}

func (h *Handler) deleteMemory(w http.ResponseWriter, r *http.Request) {
	memories, err := h.gifts.DeleteMemory(chi.URLParam(r, "id"))
	h.answerMemories(w, r, memories, err)
}

func (h *Handler) adminMemory(size gift.Size) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		f, err := h.gifts.Memory(chi.URLParam(r, "id"), size)
		h.servePhoto(w, r, f, err)
	}
}

func (h *Handler) visitorMemory(size gift.Size) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		f, err := h.gifts.VisitorMemory(chi.URLParam(r, "id"), size)
		h.servePhoto(w, r, f, err)
	}
}

// parsePosition reads a position sent as two numbers, in degrees.
func parsePosition(lat, lon string) (gift.Position, error) {
	la, errLat := strconv.ParseFloat(lat, 64)
	lo, errLon := strconv.ParseFloat(lon, 64)

	if errLat != nil || errLon != nil {
		return gift.Position{}, &gift.InputError{Code: apierr.PositionInvalid}
	}

	return gift.Position{Lat: la, Lon: lo}, nil
}
