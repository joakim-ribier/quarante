package handler

import (
	"errors"
	"io"
	"net/http"
	"os"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// multipartOverhead is the room a multipart body takes beyond its file.
const multipartOverhead = 64 << 10

// readUpload reads a multipart upload: "photo", shrunk for the pages, and
// "original", as picked (optional). On failure it has answered already.
func (h *Handler) readUpload(w http.ResponseWriter, r *http.Request) (gift.Upload, bool) {
	r.Body = http.MaxBytesReader(w, r.Body, gift.MaxPhotoBytes+gift.MaxOriginalBytes+multipartOverhead)

	photo, ok := h.readFile(w, r, "photo", gift.MaxPhotoBytes)
	if !ok || photo == nil {
		if ok {
			writeCode(w, http.StatusBadRequest, apierr.PhotoMissing)
		}

		return gift.Upload{}, false
	}

	original, ok := h.readFile(w, r, "original", gift.MaxOriginalBytes)
	if !ok {
		return gift.Upload{}, false
	}

	return gift.Upload{Photo: photo, Original: original}, true
}

// readFile reads the file field of a multipart upload, max bytes at most;
// nil without it. On failure it has answered already.
func (h *Handler) readFile(w http.ResponseWriter, r *http.Request, field string, limit int64) ([]byte, bool) {
	file, _, err := r.FormFile(field)
	if errors.Is(err, http.ErrMissingFile) {
		return nil, true
	}

	if err != nil {
		writeCode(w, http.StatusBadRequest, apierr.UploadInvalid)
		return nil, false
	}
	// One byte past the limit, so the service sees a photo that is too big.
	b, err := io.ReadAll(io.LimitReader(file, limit+1))
	h.close(file, "uploaded "+field)

	if err != nil {
		writeCode(w, http.StatusBadRequest, apierr.PhotoUnreadable)
		return nil, false
	}

	return b, true
}

func (h *Handler) uploadPhoto(w http.ResponseWriter, r *http.Request) {
	up, ok := h.readUpload(w, r)
	if !ok {
		return
	}

	c, err := h.gifts.SetPhoto(caseNumber(r), up)
	h.answerCase(w, r, c, err)
}

func (h *Handler) setPhotoCrop(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Crop store.Crop `json:"crop"`
	}
	if !readJSON(w, r, &in) {
		return
	}

	c, err := h.gifts.SetPhotoCrop(caseNumber(r), in.Crop)
	h.answerCase(w, r, c, err)
}

func (h *Handler) deletePhoto(w http.ResponseWriter, r *http.Request) {
	c, err := h.gifts.DeletePhoto(caseNumber(r))
	h.answerCase(w, r, c, err)
}

func (h *Handler) visitorPhoto(w http.ResponseWriter, r *http.Request) {
	f, err := h.gifts.VisitorPhoto(caseNumber(r))
	h.servePhoto(w, r, f, err)
}

func (h *Handler) adminPhoto(w http.ResponseWriter, r *http.Request) {
	f, err := h.gifts.Photo(caseNumber(r))
	h.servePhoto(w, r, f, err)
}

// servePhoto sends an opened photo. Its URL changes with the file, so the
// browser may keep it.
func (h *Handler) servePhoto(w http.ResponseWriter, r *http.Request, f *os.File, err error) {
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	defer h.close(f, "photo")

	info, err := f.Stat()
	if err != nil {
		h.writeError(w, r, err)
		return
	}

	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
	http.ServeContent(w, r, "", info.ModTime(), f)
}
