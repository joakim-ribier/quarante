package gift

import (
	"os"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// Content is what a case holds, shown once it is ready or open.
type Content struct {
	Title   string
	Message string
	Kind    string
	// GiftDay is the day the gift takes place; empty: the case's date.
	GiftDay string
	PhotoID string // empty without a photo; changes with each new photo
	// Crop frames the photo in its polaroid.
	Crop     store.Crop
	OpenedAt *time.Time
	// Reply is what the visitor sent back; ReplyPhotoIDs name its photos,
	// as PhotoID.
	Reply         store.Reply
	ReplyPhotoIDs []string
	// Draft is the reply's, its photos by id.
	Draft *PageDraft
}

// VisitorCase is a case as the visitor may see it.
type VisitorCase struct {
	N     int
	Date  string // empty while not decided
	State calendar.State
	// OpensAt is when a locked case opens, for the countdown; zero unless
	// the case is activated: a countdown ending on a closed case would
	// disappoint.
	OpensAt time.Time
	// Content is nil for a locked case. In the calendar it is set only for
	// an open case; opening returns it whole.
	Content *Content
}

// Calendar is the visitor's page.
type Calendar struct {
	Settings    store.Settings
	OpenedCount int
	// Next is the nearest date ahead of a locked case; empty when no date
	// is ahead ("bientôt").
	Next string
	// NextAt is when the case of Next opens, if it is activated; zero
	// otherwise.
	NextAt time.Time
	Cases  []VisitorCase
	// Memories are the collage's photos; empty unless the background is
	// the collage.
	Memories []MemoryView
}

func contentOf(c store.Case) *Content {
	return &Content{
		Title:    c.Title,
		Message:  c.Message,
		Kind:     c.Kind,
		GiftDay:  c.GiftDay,
		PhotoID:  photoID(c.Photo),
		Crop:     c.PhotoCrop,
		OpenedAt: c.OpenedAt,
		// The calendar's grid does not show it, the case's page does.
		Reply:         c.Reply,
		ReplyPhotoIDs: replyPhotoIDs(c.Reply),
		Draft:         pageDraft(c.Reply.Draft),
	}
}

// Calendar returns the visitor's page at the current time.
func (s *Service) Calendar() Calendar {
	d, now := s.store.Get(), s.now()

	cal := Calendar{
		Settings: d.Settings,
		Cases:    make([]VisitorCase, 0, len(d.Cases)),
		Memories: []MemoryView{},
	}
	if d.Settings.Background == store.BackgroundCollage {
		cal.Memories = s.memoryViews(d.Memories)
	}

	var next time.Time

	for _, c := range d.Cases {
		vc := VisitorCase{N: c.N, Date: c.Date, State: stateOf(c, d.Settings, now)}
		switch vc.State {
		case calendar.Open:
			cal.OpenedCount++
			vc.Content = contentOf(c)
		case calendar.Locked:
			// Only openings still ahead: a past one waiting for its gift
			// would give a hint.
			at := opensAt(c, d.Settings)
			if at.IsZero() || calendar.Reached(at, now) {
				break
			}

			if c.Active {
				vc.OpensAt = at
			}

			if next.IsZero() || at.Before(next) {
				next, cal.Next, cal.NextAt = at, c.Date, vc.OpensAt
			}
		case calendar.Ready:
			// The envelope shows; its content stays inside until opened.
		}

		cal.Cases = append(cal.Cases, vc)
	}

	return cal
}

// Open opens a ready case, recording the first opening, or reopens an open
// one, and returns it whole. A locked case is ErrNotFound.
func (s *Service) Open(n int) (VisitorCase, error) {
	now, settings := s.now(), s.store.Get().Settings

	c, err := s.updateCase(n, func(_ *store.Data, c *store.Case) error {
		switch stateOf(*c, settings, now) {
		case calendar.Locked:
			return ErrNotFound
		case calendar.Ready:
			opened := now
			c.OpenedAt = &opened
		case calendar.Open:
		}

		return nil
	})
	if err != nil {
		return VisitorCase{}, err
	}

	return visitorCaseOf(c, settings, now), nil
}

// visitorCaseOf is a ready or open case, whole.
func visitorCaseOf(c store.Case, settings store.Settings, now time.Time) VisitorCase {
	return VisitorCase{N: c.N, Date: c.Date, State: stateOf(c, settings, now), Content: contentOf(c)}
}

// VisitorPhoto opens the photo of case n, if the visitor may see it.
func (s *Service) VisitorPhoto(n int) (*os.File, error) {
	d := s.store.Get()

	c := d.Case(n)
	if c == nil || stateOf(*c, d.Settings, s.now()) == calendar.Locked {
		return nil, ErrNotFound
	}

	return s.openPhoto(c.Photo)
}
