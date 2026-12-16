package gift

import (
	"strings"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// AdminCase is a case as the admin sees it: everything, with its state.
type AdminCase struct {
	store.Case
	// OpensAt is when the case opens, at its own hour or the settings';
	// zero without a date.
	OpensAt time.Time
	PhotoID string
	// ReplyPhotoIDs name the visitor's photos of the moment, as PhotoID.
	ReplyPhotoIDs []string
	State         calendar.State
	Status        calendar.Status
}

// CaseInput is what the admin writes in a case.
type CaseInput struct {
	Date    string // empty: not decided yet
	Time    string // empty: the settings' hour
	GiftDay string // empty: the case's date
	Title   string
	Message string
	Kind    string
}

func adminCaseOf(c store.Case, s store.Settings, now time.Time) AdminCase {
	opened, opens := c.OpenedAt != nil, opensAt(c, s)

	return AdminCase{
		Case:          c,
		OpensAt:       opens,
		PhotoID:       photoID(c.Photo),
		ReplyPhotoIDs: replyPhotoIDs(c.Reply),
		State:         calendar.StateOf(opens, c.Active, opened, now),
		Status:        calendar.StatusOf(opens, c.Active, opened, now),
	}
}

// Settings returns the general settings.
func (s *Service) Settings() store.Settings {
	return s.store.Get().Settings
}

// UpdateSettings checks and saves the general settings; it returns them as
// saved (trimmed).
func (s *Service) UpdateSettings(in store.Settings) (store.Settings, error) {
	if err := validateSettings(&in); err != nil {
		return store.Settings{}, err
	}

	now := s.now()
	err := s.store.Update(func(d *store.Data) error {
		d.Settings = in
		rearmReminders(d, now)

		return nil
	})

	return in, err
}

// Cases returns the 40 cases.
func (s *Service) Cases() []AdminCase {
	d, now := s.store.Get(), s.now()

	out := make([]AdminCase, 0, len(d.Cases))
	for _, c := range d.Cases {
		out = append(out, adminCaseOf(c, d.Settings, now))
	}

	return out
}

// Case returns case n.
func (s *Service) Case(n int) (AdminCase, error) {
	d := s.store.Get()

	c := d.Case(n)
	if c == nil {
		return AdminCase{}, ErrNotFound
	}

	return adminCaseOf(*c, d.Settings, s.now()), nil
}

// change applies fn to case n and returns it as the admin sees it after.
func (s *Service) change(n int, fn func(c *store.Case) error) (AdminCase, error) {
	return s.changeIn(n, func(_ *store.Data, c *store.Case) error { return fn(c) })
}

// changeIn is change, with the whole data for fn: to free the files the
// case lets go.
func (s *Service) changeIn(n int, fn func(d *store.Data, c *store.Case) error) (AdminCase, error) {
	now := s.now()

	var after AdminCase

	err := s.store.Update(func(d *store.Data) error {
		c := d.Case(n)
		if c == nil {
			return ErrNotFound
		}

		if err := fn(d, c); err != nil {
			return err
		}

		rearmReminders(d, now)
		after = adminCaseOf(*c, d.Settings, now)

		return nil
	})

	return after, err
}

// rearmReminders forgets the reminder sent for a case not opened whose
// opening is now ahead (a new date or hour): it goes again then.
func rearmReminders(d *store.Data, now time.Time) {
	for i := range d.Cases {
		c := &d.Cases[i]
		if c.NotifiedAt != nil && c.OpenedAt == nil && !calendar.Reached(opensAt(*c, d.Settings), now) {
			c.NotifiedAt = nil
		}
	}
}

// UpdateCase checks and saves what case n holds. An active case keeps a
// title and a date.
func (s *Service) UpdateCase(n int, in CaseInput) (AdminCase, error) {
	if err := validateCase(&in); err != nil {
		return AdminCase{}, err
	}

	return s.change(n, func(c *store.Case) error {
		if c.Active && c.OpenedAt == nil {
			switch {
			case in.Title == "":
				return &StateError{Code: apierr.TitleRequiredWhileActive}
			case in.Date == "":
				return &StateError{Code: apierr.DateRequiredWhileActive}
			}
		}

		c.Date, c.Time, c.GiftDay = in.Date, in.Time, in.GiftDay
		c.Title, c.Message, c.Kind = in.Title, in.Message, in.Kind

		return nil
	})
}

// SwapGifts exchanges what cases n and with hold: the gift, its photo, and
// her reply to it. Each keeps its date and hour, so that the cases still open
// in order. Neither may be activated: she may have been told of it already.
func (s *Service) SwapGifts(n, with int) ([]AdminCase, error) {
	if n == with {
		return nil, &InputError{Code: apierr.CaseSame}
	}

	err := s.store.Update(func(d *store.Data) error {
		a, b := d.Case(n), d.Case(with)
		if a == nil || b == nil {
			return ErrNotFound
		}

		for _, c := range []*store.Case{a, b} {
			if c.Active || c.OpenedAt != nil {
				return &StateError{Code: apierr.CaseNotMovable, Params: map[string]any{"n": c.N}}
			}
		}

		*a, *b = *b, *a
		a.N, b.N = b.N, a.N
		a.Date, b.Date = b.Date, a.Date
		a.Time, b.Time = b.Time, a.Time

		return nil
	})
	if err != nil {
		return nil, err
	}

	s.log.Info("gifts swapped", "case", n, "with", with)

	return s.Cases(), nil
}

// InsertCase empties case n for a new gift: it and each case after it move
// one case on, up to the first empty case, which they take. A case moves
// whole: gift, date, hour, activation, reminder. So the calendar keeps its
// order, and case n is left with no date, for the new gift's. A case she
// has opened does not move: she has seen it there.
func (s *Service) InsertCase(n int) ([]AdminCase, error) {
	err := s.store.Update(func(d *store.Data) error {
		if d.Case(n) == nil {
			return ErrNotFound
		}

		free := n
		for ; d.Case(free) != nil && !isEmpty(*d.Case(free)); free++ {
			if c := d.Case(free); c.OpenedAt != nil {
				return &StateError{Code: apierr.InsertOpened, Params: map[string]any{"n": c.N}}
			}
		}

		if d.Case(free) == nil {
			return &StateError{Code: apierr.InsertNoRoom, Params: map[string]any{"n": n}}
		}

		for i := free; i > n; i-- {
			c := d.Case(i)
			*c = *d.Case(i - 1)
			c.N = i
		}

		*d.Case(n) = store.Case{N: n}

		return nil
	})
	if err != nil {
		return nil, err
	}

	s.log.Info("case inserted", "case", n)

	return s.Cases(), nil
}

// RemoveCase takes out the empty case n: each case after it moves one case
// back, whole, up to the next empty case or the last case, which is left
// empty. The inverse of InsertCase: case n's own date goes, the next gift
// coming with its own. A case she has opened does not move.
func (s *Service) RemoveCase(n int) ([]AdminCase, error) {
	err := s.store.Update(func(d *store.Data) error {
		if d.Case(n) == nil {
			return ErrNotFound
		}

		if !isEmpty(*d.Case(n)) {
			return &StateError{Code: apierr.RemoveNotEmpty, Params: map[string]any{"n": n}}
		}

		last := n
		for ; d.Case(last+1) != nil && !isEmpty(*d.Case(last + 1)); last++ {
			if c := d.Case(last + 1); c.OpenedAt != nil {
				return &StateError{Code: apierr.RemoveOpened, Params: map[string]any{"n": c.N}}
			}
		}

		if last == n {
			return &StateError{Code: apierr.RemoveNothingAfter, Params: map[string]any{"n": n}}
		}

		for i := n; i < last; i++ {
			c := d.Case(i)
			*c = *d.Case(i + 1)
			c.N = i
		}

		*d.Case(last) = store.Case{N: last}

		return nil
	})
	if err != nil {
		return nil, err
	}

	s.log.Info("case removed", "case", n)

	return s.Cases(), nil
}

// isEmpty tells whether a case holds no gift yet (ui: lib/status, isEmptyCase).
func isEmpty(c store.Case) bool {
	return c.Title == "" && c.Photo == "" && strings.TrimSpace(c.Message) == ""
}

// Activate makes case n openable from its date. It needs a title and a date.
func (s *Service) Activate(n int) (AdminCase, error) {
	now := s.now()

	return s.change(n, func(c *store.Case) error {
		switch {
		case c.Title == "":
			return &StateError{Code: apierr.TitleRequiredToActivate}
		case c.Date == "":
			return &StateError{Code: apierr.DateRequiredToActivate}
		case c.Active:
			return nil
		}

		activated := now
		c.Active, c.ActivatedAt = true, &activated

		return nil
	})
}

// Deactivate takes case n back, as long as it has not been opened.
func (s *Service) Deactivate(n int) (AdminCase, error) {
	return s.change(n, func(c *store.Case) error {
		if c.OpenedAt != nil {
			return &StateError{Code: apierr.CaseAlreadyOpened}
		}

		// Taken back: its reminder goes again when it is activated again.
		c.Active, c.ActivatedAt, c.NotifiedAt = false, nil, nil

		return nil
	})
}

// ResetCase empties case n as it was at the start: no date, gift, photo,
// activation, opening, reminder or reply. Its photo files go too.
func (s *Service) ResetCase(n int) (AdminCase, error) {
	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	var gone released

	c, err := s.changeIn(n, func(d *store.Data, c *store.Case) error {
		files := []string{c.Photo}
		for _, p := range c.Reply.Photos {
			files = append(files, p.File)
		}

		if c.Reply.Souvenir != nil {
			files = append(files, c.Reply.Souvenir.File)
			files = append(files, recipeFiles(c.Reply.Souvenir.Recipe)...)
		}

		*c = store.Case{N: c.N}
		gone = release(d, files...)

		return nil
	})
	if err != nil {
		return AdminCase{}, err
	}

	s.drop(gone)

	s.log.Info("case reset", "case", n)

	return c, nil
}

// ForgetOpening clears the opening of case n, to try it again.
func (s *Service) ForgetOpening(n int) (AdminCase, error) {
	return s.change(n, func(c *store.Case) error {
		c.OpenedAt = nil
		return nil
	})
}
