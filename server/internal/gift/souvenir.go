package gift

import (
	"errors"
	"fmt"
	"io"
	"os"
	"slices"
	"strconv"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// MakeSouvenir keeps the picture "Mon souvenir" made of open case n, a
// JPEG, and what it was drawn from (recipe, nil if the page sent none):
// once for all, a second is refused.
func (s *Service) MakeSouvenir(n int, picture []byte, recipe *RecipeIn) (VisitorCase, error) {
	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	name, err := s.savePhoto(strconv.Itoa(n)+"-souvenir", picture)
	if err != nil {
		return VisitorCase{}, err
	}

	var gone released

	c, err := s.reply(n, func(d *store.Data, r *store.Reply) error {
		if r.Souvenir != nil {
			return &StateError{Code: apierr.SouvenirAlreadyMade}
		}

		var kept *store.Recipe

		if recipe != nil {
			var err error
			if kept, err = recipeOf(d, d.Case(n), *recipe); err != nil {
				return err
			}
		}

		r.Souvenir = &store.Souvenir{File: name, At: s.now(), Recipe: kept}
		r.Draft = nil
		gone = keepLaid(d, r)

		return nil
	})
	if err != nil {
		return VisitorCase{}, errors.Join(err, s.removePhoto(name))
	}

	s.drop(gone)

	return c, nil
}

// keepLaid lets go, once her souvenir is made, of her photos it does not
// show: they were only there for it. With no recipe, which it shows is not
// known, and all stay.
func keepLaid(d *store.Data, r *store.Reply) released {
	recipe := r.Souvenir.Recipe
	if recipe == nil {
		return released{}
	}

	laid := recipeFiles(recipe)

	var unlaid []string

	r.Photos = slices.DeleteFunc(r.Photos, func(p store.ReplyPhoto) bool {
		if slices.Contains(laid, p.File) {
			return false
		}

		unlaid = append(unlaid, p.File)

		return true
	})

	return release(d, unlaid...)
}

// VisitorSouvenir opens the souvenir of case n at size, while the case is
// open.
func (s *Service) VisitorSouvenir(n int, size Size) (*os.File, error) {
	d := s.store.Get()

	c := d.Case(n)
	if c == nil || stateOf(*c, d.Settings, s.now()) != calendar.Open {
		return nil, ErrNotFound
	}

	return s.openSouvenir(c.Reply, size)
}

// Souvenir opens the souvenir of case n at size, for the admin.
func (s *Service) Souvenir(n int, size Size) (*os.File, error) {
	d := s.store.Get()

	c := d.Case(n)
	if c == nil {
		return nil, ErrNotFound
	}

	return s.openSouvenir(c.Reply, size)
}

// KeptSouvenir is the souvenir of case n, for the admin to mail it again:
// the picture, and when she made it. Refused without her address.
func (s *Service) KeptSouvenir(n int) ([]byte, time.Time, error) {
	d := s.store.Get()

	c := d.Case(n)
	if c == nil || c.Reply.Souvenir == nil {
		return nil, time.Time{}, ErrNotFound
	}

	if err := s.checkMailTo(); err != nil {
		return nil, time.Time{}, err
	}

	kept := *c.Reply.Souvenir

	f, err := s.openPhoto(kept.File)
	if err != nil {
		return nil, time.Time{}, err
	}
	defer f.Close() //nolint:errcheck // read only

	picture, err := io.ReadAll(f)
	if err != nil {
		return nil, time.Time{}, fmt.Errorf("read souvenir: %w", err)
	}

	return picture, kept.At, nil
}

func (s *Service) openSouvenir(r store.Reply, size Size) (*os.File, error) {
	if r.Souvenir == nil {
		return nil, ErrNotFound
	}

	return s.openPhotoAs(r.Souvenir.File, size)
}
