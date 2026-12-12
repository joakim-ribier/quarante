package gift

import (
	"errors"
	"os"
	"slices"
	"strconv"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// ReplyInput is what the visitor writes back about an open case.
type ReplyInput struct {
	Heart bool
	Word  string
}

const (
	// maxReplyWord is the longest word back, a few lines.
	maxReplyWord = 1000
	// MaxReplyPhotos is how many photos of the moment a reply holds: as
	// many as the places beside the gift on her souvenir.
	MaxReplyPhotos = 3
)

// SetReply saves the visitor's heart and word for open case n.
func (s *Service) SetReply(n int, in ReplyInput) (VisitorCase, error) {
	if err := checkTexts(textRule{value: &in.Word, field: "word", maxRunes: maxReplyWord}); err != nil {
		return VisitorCase{}, err
	}

	return s.reply(n, func(_ *store.Data, r *store.Reply) error {
		r.Heart, r.Word = in.Heart, in.Word
		return nil
	})
}

// AddReplyPhoto adds a photo of the moment to the reply of open case n,
// MaxReplyPhotos at most. It joins the collage too, as if the admin had
// sent it; meta is what her browser read on it, left aside when wrong: her
// photo matters more.
func (s *Service) AddReplyPhoto(n int, up Upload, meta MemoryMeta) (VisitorCase, error) {
	town, err := s.readMeta(&meta, up)
	if err != nil {
		s.log.Warn("reply photo without its facts", "case", n, "error", err)

		meta, town = MemoryMeta{Source: originalSource(up)}, ""
	}

	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	st, err := s.storeUpload(strconv.Itoa(n)+"-reply", up)
	if err != nil {
		return VisitorCase{}, err
	}

	c, err := s.reply(n, func(d *store.Data, r *store.Reply) error {
		if len(r.Photos) >= MaxReplyPhotos {
			return &StateError{Code: apierr.ReplyPhotosFull, Params: map[string]any{"max": MaxReplyPhotos}}
		}

		if slices.ContainsFunc(r.Photos, func(p store.ReplyPhoto) bool { return p.File == st.photo }) {
			return &StateError{Code: apierr.ReplyPhotoDuplicate}
		}

		r.Photos = append(r.Photos, store.ReplyPhoto{File: st.photo, Crop: store.Centered})
		recordOriginal(d, st)
		collect(d, st.photo, meta, town)

		return nil
	})
	if err != nil {
		return VisitorCase{}, errors.Join(err, s.forget(st))
	}

	return c, nil
}

// DeleteReplyPhoto removes the photo of the moment id from the reply of
// open case n.
func (s *Service) DeleteReplyPhoto(n int, id string) (VisitorCase, error) {
	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	var gone released

	c, err := s.reply(n, func(d *store.Data, r *store.Reply) error {
		i := replyPhotoIndex(*r, id)
		if i < 0 {
			return ErrNotFound
		}

		removed := r.Photos[i].File
		r.Photos = slices.Delete(r.Photos, i, i+1)
		gone = release(d, removed)

		return nil
	})
	if err != nil {
		return VisitorCase{}, err
	}

	s.drop(gone)

	return c, nil
}

// SetReplyPhotoCrop frames her photo of the moment id of open case n.
func (s *Service) SetReplyPhotoCrop(n int, id string, crop store.Crop) (VisitorCase, error) {
	if err := checkCrop(crop); err != nil {
		return VisitorCase{}, err
	}

	return s.reply(n, func(_ *store.Data, r *store.Reply) error {
		i := replyPhotoIndex(*r, id)
		if i < 0 {
			return ErrNotFound
		}

		r.Photos[i].Crop = crop

		return nil
	})
}

// reply changes the reply of case n with fn and dates it. Only an open
// case takes one; any other is ErrNotFound, as for its photo.
func (s *Service) reply(n int, fn func(d *store.Data, r *store.Reply) error) (VisitorCase, error) {
	now, settings := s.now(), s.store.Get().Settings

	c, err := s.updateCase(n, func(d *store.Data, c *store.Case) error {
		if stateOf(*c, settings, now) != calendar.Open {
			return ErrNotFound
		}

		if err := fn(d, &c.Reply); err != nil {
			return err
		}

		c.Reply.At = now

		return nil
	})
	if err != nil {
		return VisitorCase{}, err
	}

	s.log.Info("reply", "case", n)

	return visitorCaseOf(c, settings, now), nil
}

// VisitorReplyPhoto opens the photo of the moment id of case n, while the
// case is open.
func (s *Service) VisitorReplyPhoto(n int, id string) (*os.File, error) {
	d := s.store.Get()

	c := d.Case(n)
	if c == nil || stateOf(*c, d.Settings, s.now()) != calendar.Open {
		return nil, ErrNotFound
	}

	return s.openReplyPhoto(c.Reply, id)
}

// ReplyPhoto opens the photo of the moment id of case n, for the admin.
func (s *Service) ReplyPhoto(n int, id string) (*os.File, error) {
	d := s.store.Get()

	c := d.Case(n)
	if c == nil {
		return nil, ErrNotFound
	}

	return s.openReplyPhoto(c.Reply, id)
}

// openReplyPhoto opens a stored photo of r: id never reaches the file
// system.
func (s *Service) openReplyPhoto(r store.Reply, id string) (*os.File, error) {
	i := replyPhotoIndex(r, id)
	if i < 0 {
		return nil, ErrNotFound
	}

	return s.openPhoto(r.Photos[i].File)
}

// replyPhotoIndex is where the photo id is in r, or -1.
func replyPhotoIndex(r store.Reply, id string) int {
	return slices.IndexFunc(r.Photos, func(p store.ReplyPhoto) bool { return photoID(p.File) == id })
}

// replyPhotoIDs names the photos of r, as PhotoID does.
func replyPhotoIDs(r store.Reply) []string {
	ids := make([]string, 0, len(r.Photos))
	for _, p := range r.Photos {
		ids = append(ids, photoID(p.File))
	}

	return ids
}
