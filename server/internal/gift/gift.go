// Package gift is Quarante's business layer: the 40 gift cases, what the
// visitor may see and open, and what the admin may change. It knows nothing
// of HTTP; the handler package translates.
//
// Rule of the visitor's side: the title, message and photo of a case leave
// this package only once that case is ready or open.
package gift

import (
	"errors"
	"fmt"
	"log/slog"
	"os"
	"sync"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
	"github.com/joakim-ribier/quarante/server/internal/thumb"
)

// ErrNotFound is returned for a case that does not exist, and to the visitor
// for a case that is still locked: both look the same from outside.
var ErrNotFound = errors.New("gift: not found")

// InputError is a value to correct. Code (apierr) says which, for the page
// to word; Params are the values its words need, if any.
type InputError struct {
	Code   string
	Params map[string]any
}

func (e *InputError) Error() string { return e.Code }

// overMax is the InputError of code for a value over limit, given in the param
// "max".
func overMax(code string, limit int) *InputError {
	return &InputError{Code: code, Params: map[string]any{"max": limit}}
}

// StateError is an action the case's state does not allow. Code (apierr)
// says which, for the page to word; Params are the values its words need, if
// any.
type StateError struct {
	Code   string
	Params map[string]any
}

func (e *StateError) Error() string { return e.Code }

// Places names the town nearest to a position (degrees), or "".
type Places interface {
	Nearest(lat, lon float64) string
	// Len is how many towns it knows.
	Len() int
}

// Service holds the cases and their photos.
type Service struct {
	store  *store.Store
	photos *os.Root
	// originals keeps the photos as picked, for an album; never shown.
	originals *os.Root
	// thumbs keeps the thumbnails of the photos shown small; nil when its
	// folder cannot be written: the photos are shown whole instead.
	thumbs *thumb.Cache
	// filesMu keeps one photo change at a time from its files to the data:
	// a file found unused is not taken again meanwhile.
	filesMu sync.Mutex
	places  Places // nil: photos get no town
	now     func() time.Time
	log     *slog.Logger
}

// Folders are where the photo files go: shrunk for the pages, as picked,
// and as thumbnails (a cache).
type Folders struct {
	Photos, Originals, Thumbs string
}

// New returns a service over st, keeping its photo files in folders. places
// names where memories were taken (nil: nowhere). now is the clock
// (time.Now in production). Close releases the folders.
func New(st *store.Store, folders Folders, places Places, now func() time.Time, log *slog.Logger) (*Service, error) {
	photos, err := os.OpenRoot(folders.Photos)
	if err != nil {
		return nil, fmt.Errorf("open photos folder: %w", err)
	}

	originals, err := os.OpenRoot(folders.Originals)
	if err != nil {
		return nil, errors.Join(fmt.Errorf("open originals folder: %w", err), photos.Close())
	}

	s := &Service{store: st, photos: photos, originals: originals, places: places, now: now, log: log}

	// Without thumbnails the pages still work, on the whole photos.
	if s.thumbs, err = thumb.Open(folders.Thumbs); err != nil {
		log.Warn("no thumbnails: the photos are shown whole", "error", err)
	}

	if err := st.Update(fillSources); err != nil {
		return nil, errors.Join(err, s.Close())
	}

	return s, nil
}

// Close releases the folders.
func (s *Service) Close() error {
	err := errors.Join(s.photos.Close(), s.originals.Close())
	if s.thumbs != nil {
		err = errors.Join(err, s.thumbs.Close())
	}

	return err
}

// VisitorToken is the secret part of the visitor's link.
func (s *Service) VisitorToken() string {
	return s.store.Get().VisitorToken
}

// RenewVisitorToken replaces the visitor's link with a new one and returns its
// token. The old link opens nothing any more, and the sessions it opened end:
// a visitor's cookie follows the token (auth.Signer.IsVisitor).
func (s *Service) RenewVisitorToken() (string, error) {
	token, err := store.RandomToken(store.VisitorTokenBytes)
	if err != nil {
		return "", fmt.Errorf("new visitor token: %w", err)
	}

	err = s.store.Update(func(d *store.Data) error {
		d.VisitorToken = token
		return nil
	})
	if err != nil {
		return "", err
	}

	s.log.Info("visitor link renewed")

	return token, nil
}

// opensAt is the instant case c opens: its date at its hour, or the
// settings' hour; zero without a date.
func opensAt(c store.Case, s store.Settings) time.Time {
	clock := c.Time
	if clock == "" {
		clock = s.OpenTime
	}

	return calendar.OpensAt(c.Date, clock)
}

func stateOf(c store.Case, s store.Settings, now time.Time) calendar.State {
	return calendar.StateOf(opensAt(c, s), c.Active, c.OpenedAt != nil, now)
}

// updateCase applies fn to case n and saves; it returns the case after.
func (s *Service) updateCase(n int, fn func(d *store.Data, c *store.Case) error) (store.Case, error) {
	var after store.Case

	err := s.store.Update(func(d *store.Data) error {
		c := d.Case(n)
		if c == nil {
			return ErrNotFound
		}

		if err := fn(d, c); err != nil {
			return err
		}

		after = *c

		return nil
	})

	return after, err
}
