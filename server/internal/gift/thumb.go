package gift

import (
	"errors"
	"fmt"
	"os"

	"github.com/joakim-ribier/quarante/server/internal/store"
)

// The thumbnails of the photos shown small: the collage's and her
// souvenirs. Made as their photo is stored, and at start for those missing
// (MakeMissingThumbs); asked for before, made then. Never a reason to fail:
// without one, the photo is sent whole.

// Size is which file of a photo to send.
type Size int

const (
	// Whole is the photo as stored, for a page that shows it big.
	Whole Size = iota
	// Thumb is its thumbnail, for the collage and the piles.
	Thumb
)

var errNoThumbs = errors.New("no thumbnails folder")

// openPhotoAs opens the stored photo name at size.
func (s *Service) openPhotoAs(name string, size Size) (*os.File, error) {
	if size == Whole {
		return s.openPhoto(name)
	}

	err := s.makeThumb(name)
	if errors.Is(err, ErrNotFound) {
		return nil, err
	}

	if err == nil {
		f, openErr := s.thumbs.Open(name)
		if openErr == nil {
			return f, nil
		}

		err = openErr
	}

	s.log.Warn("photo sent whole: no thumbnail", "file", name, "error", err)

	return s.openPhoto(name)
}

// makeThumb makes the thumbnail of the stored photo name, unless it has one.
func (s *Service) makeThumb(name string) error {
	if s.thumbs == nil {
		return errNoThumbs
	}

	if s.thumbs.Has(name) {
		return nil
	}

	f, err := s.openPhoto(name)
	if err != nil {
		return err
	}
	defer f.Close() //nolint:errcheck // read only

	if err := s.thumbs.Make(name, f); err != nil {
		return fmt.Errorf("thumbnail of %s: %w", name, err)
	}

	return nil
}

// thumbStored makes the thumbnail of a photo just stored. A failure is only
// logged: the photo is kept, and its thumbnail made again when asked for.
func (s *Service) thumbStored(name string) {
	if err := s.makeThumb(name); err != nil && !errors.Is(err, errNoThumbs) {
		s.log.Warn("thumbnail not made", "file", name, "error", err)
	}
}

// removeThumb deletes the thumbnail of a photo gone.
func (s *Service) removeThumb(name string) error {
	if s.thumbs == nil {
		return nil
	}

	return s.thumbs.Remove(name)
}

// hasThumb tells whether the stored photo name has its thumbnail.
func (s *Service) hasThumb(name string) bool {
	return s.thumbs != nil && s.thumbs.Has(name)
}

// shownSmall lists the photos that have a thumbnail: the collage's, then her
// souvenirs.
func shownSmall(d store.Data) []string {
	out := make([]string, 0, len(d.Memories))
	for _, m := range d.Memories {
		out = append(out, m.File)
	}

	for _, c := range d.Cases {
		if c.Reply.Souvenir != nil {
			out = append(out, c.Reply.Souvenir.File)
		}
	}

	return out
}

// MakeMissingThumbs makes the thumbnails missing, from the photos stored
// before them or after the cache was emptied. Long with many photos: run it
// on its own, the pages meanwhile make those they ask for.
func (s *Service) MakeMissingThumbs() {
	if s.thumbs == nil {
		return
	}

	made, failed := 0, 0

	for _, name := range shownSmall(s.store.Get()) {
		if s.thumbs.Has(name) {
			continue
		}

		if err := s.makeThumb(name); err != nil {
			failed++

			s.log.Warn("thumbnail not made", "file", name, "error", err)

			continue
		}

		made++
	}

	if made > 0 || failed > 0 {
		s.log.Info("missing thumbnails made", "made", made, "failed", failed)
	}
}
