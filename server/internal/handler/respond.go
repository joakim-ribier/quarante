package handler

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/gift"
)

// maxJSONBytes bounds a JSON request body.
const maxJSONBytes = 64 << 10

// failure is the body of an error answer: a code (apierr) for the page to
// word, and the values its words need, if any.
type failure struct {
	Error  string         `json:"error"`
	Params map[string]any `json:"params,omitempty"`
}

func (h *Handler) writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)

	if err := json.NewEncoder(w).Encode(v); err != nil {
		h.log.Warn("write response", "error", err)
	}
}

func writeCode(w http.ResponseWriter, status int, code string) {
	writeFailure(w, status, failure{Error: code})
}

func writeFailure(w http.ResponseWriter, status int, f failure) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	// The body is ours and short: encoding cannot fail but on a closed
	// connection, which there is no one left to tell.
	_ = json.NewEncoder(w).Encode(f)
}

// writeError answers a service error: its code as it is, anything
// unexpected as a plain 500, logged.
// isInputError finds a value the admin should correct in err.
func isInputError(err error) (*gift.InputError, bool) {
	return errors.AsType[*gift.InputError](err)
}

func (h *Handler) writeError(w http.ResponseWriter, r *http.Request, err error) {
	if input, ok := isInputError(err); ok {
		writeFailure(w, http.StatusBadRequest, failure{Error: input.Code, Params: input.Params})
		return
	}

	if state, ok := errors.AsType[*gift.StateError](err); ok {
		writeFailure(w, http.StatusConflict, failure{Error: state.Code, Params: state.Params})
		return
	}

	if errors.Is(err, gift.ErrNotFound) {
		writeCode(w, http.StatusNotFound, apierr.NotFound)
		return
	}

	h.log.Error("request failed", "method", r.Method, "path", r.URL.Path, "error", err)
	writeCode(w, http.StatusInternalServerError, apierr.ServerError)
}

// close closes what a handler opened; a failure is only worth a log line.
func (h *Handler) close(c io.Closer, what string) {
	if err := c.Close(); err != nil {
		h.log.Warn("close "+what, "error", err)
	}
}

// readJSON decodes a small JSON body into v, refusing unknown fields. On
// failure it has answered already.
func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxJSONBytes))
	dec.DisallowUnknownFields()

	if err := dec.Decode(v); err != nil {
		writeCode(w, http.StatusBadRequest, apierr.BadRequest)
		return false
	}

	return true
}

// caseNumber reads {n} from the path; 0, which no case has, when it is not
// a number.
func caseNumber(r *http.Request) int {
	n, err := strconv.Atoi(chi.URLParam(r, "n"))
	if err != nil {
		return 0
	}

	return n
}
