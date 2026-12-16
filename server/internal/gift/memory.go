package gift

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"math"
	"os"
	"regexp"
	"slices"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// memoryPrefix starts the file name of a memory, apart from cases' photos.
const memoryPrefix = "memory"

// Limits of a memory's framing.
const (
	maxZoom = 5
	// maxShift bounds X and Y (percent of the frame): enough for a
	// panorama zoomed in to its edge.
	maxShift = 1000
)

var errDuplicateMemory = &StateError{Code: apierr.MemoryDuplicate}

// sourcePattern is a SHA-256 in hex, or nothing.
var sourcePattern = regexp.MustCompile(`^([0-9a-f]{64})?$`)

// MemoryView is a photo of the collage as the pages see it.
type MemoryView struct {
	ID      string
	Crop    store.Crop
	Title   string
	When    string
	TakenAt string
	Place   string
	Source  string
	// HasThumb: its thumbnail is made, for the admin to see one missing.
	HasThumb bool
	// HerCaption is the caption she wrote on it in a souvenir, for the
	// admin to take as its title or not; only while it has none.
	HerCaption string
}

// Position is where a photo was taken, in degrees.
type Position struct {
	Lat, Lon float64
}

// MemoryMeta is what the browser read on the photo as picked, before it
// shrank it: the day it was taken ("" when unknown), where (nil), and the
// file's SHA-256 in hex ("" when it could not tell).
type MemoryMeta struct {
	TakenAt  string
	Position *Position
	Source   string
}

// MemoryInput is what the admin sets on a photo of the collage: its framing
// and the words on its polaroid.
type MemoryInput struct {
	Crop  store.Crop
	Title string
	When  string
}

func (s *Service) memoryViews(d store.Data) []MemoryView {
	out := make([]MemoryView, 0, len(d.Memories))
	for _, m := range d.Memories {
		var hers string
		if m.Title == "" {
			hers = herCaption(d.Cases, m.File)
		}

		out = append(out, MemoryView{
			ID:         photoID(m.File),
			Crop:       m.Crop,
			Title:      m.Title,
			When:       m.When,
			TakenAt:    m.TakenAt,
			Place:      m.Place,
			Source:     m.Source,
			HasThumb:   s.hasThumb(m.File),
			HerCaption: hers,
		})
	}

	return out
}

func memoryIndex(memories []store.Memory, id string) int {
	return slices.IndexFunc(memories, func(m store.Memory) bool { return photoID(m.File) == id })
}

// Memories returns the collage's photos, in the order they were added.
func (s *Service) Memories() []MemoryView {
	return s.memoryViews(s.store.Get())
}

// updateMemories applies fn to the memories and saves; it returns them after.
func (s *Service) updateMemories(fn func(d *store.Data) error) ([]MemoryView, error) {
	var after store.Data

	err := s.store.Update(func(d *store.Data) error {
		if err := fn(d); err != nil {
			return err
		}

		after = *d

		return nil
	})
	if err != nil {
		return nil, err
	}

	return s.memoryViews(after), nil
}

// AddMemory stores a whole photo for the collage, centred in its frame, and
// returns the memories after.
func (s *Service) AddMemory(up Upload, meta MemoryMeta) ([]MemoryView, error) {
	town, err := s.readMeta(&meta, up)
	if err != nil {
		return nil, err
	}

	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	// Before its files: a memory already there would lend them.
	if meta.Source != "" && memoryOfSource(s.store.Get().Memories, meta.Source) != nil {
		return nil, errDuplicateMemory
	}

	st, err := s.storeUpload(memoryPrefix, up)
	if err != nil {
		return nil, err
	}

	after, err := s.updateMemories(func(d *store.Data) error {
		recordOriginal(d, st)
		collect(d, st.photo, meta, town)

		return nil
	})
	if err != nil {
		return nil, errors.Join(err, s.forget(st))
	}

	return after, nil
}

// readMeta checks what the browser read on a photo, and names its town.
// With its original, the photo's fingerprint is the original's.
func (s *Service) readMeta(meta *MemoryMeta, up Upload) (string, error) {
	if err := checkDate(meta.TakenAt, false); err != nil {
		return "", err
	}

	if up.Original != nil {
		meta.Source = originalSource(up)
	}

	if !sourcePattern.MatchString(meta.Source) {
		return "", &InputError{Code: apierr.SourceInvalid}
	}

	return s.town(meta.Position)
}

// originalSource is the fingerprint of an upload's original, "" without.
func originalSource(up Upload) string {
	if up.Original == nil {
		return ""
	}

	sum := sha256.Sum256(up.Original)

	return hex.EncodeToString(sum[:])
}

// collect adds photo to the collage, whole and centred, unless it is there
// already: the same file, or the same photo as picked. Whoever sent it.
func collect(d *store.Data, photo string, meta MemoryMeta, town string) {
	isThere := slices.ContainsFunc(d.Memories, func(m store.Memory) bool {
		return m.File == photo || (meta.Source != "" && m.Source == meta.Source)
	})
	if isThere {
		return
	}

	d.Memories = append(d.Memories, store.Memory{
		File:    photo,
		Crop:    store.Centered,
		TakenAt: meta.TakenAt,
		Place:   town,
		Source:  meta.Source,
	})
}

// town names the town nearest to p, or "" without a position or towns.
func (s *Service) town(p *Position) (string, error) {
	if p == nil {
		return "", nil
	}

	isOnEarth := math.Abs(p.Lat) <= 90 && math.Abs(p.Lon) <= 180
	if !isOnEarth {
		return "", &InputError{Code: apierr.PositionInvalid}
	}

	if s.places == nil {
		return "", nil
	}

	return s.places.Nearest(p.Lat, p.Lon), nil
}

// Towns is how many towns the server knows, to name where photos were taken;
// 0 without their list.
func (s *Service) Towns() int {
	if s.places == nil {
		return 0
	}

	return s.places.Len()
}

// UpdateMemory sets how a photo of the collage is framed and what its
// polaroid says, and returns the memories after.
func (s *Service) UpdateMemory(id string, in MemoryInput) ([]MemoryView, error) {
	if err := validateMemory(&in); err != nil {
		return nil, err
	}

	return s.updateMemories(func(d *store.Data) error {
		i := memoryIndex(d.Memories, id)
		if i < 0 {
			return ErrNotFound
		}

		m := &d.Memories[i]
		m.Crop, m.Title, m.When = in.Crop, in.Title, in.When

		return nil
	})
}

func checkCrop(c store.Crop) error {
	shiftOK := func(v float64) bool { return !math.IsNaN(v) && math.Abs(v) <= maxShift }
	zoomOK := c.Zoom >= 1 && c.Zoom <= maxZoom
	rotationOK := c.Rotation >= 0 && c.Rotation < 360 && c.Rotation%90 == 0

	if !shiftOK(c.X) || !shiftOK(c.Y) || !zoomOK || !rotationOK {
		return &InputError{Code: apierr.CropInvalid}
	}

	return nil
}

// DeleteMemory removes a photo from the collage and returns the memories
// after.
func (s *Service) DeleteMemory(id string) ([]MemoryView, error) {
	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	var gone released

	after, err := s.updateMemories(func(d *store.Data) error {
		i := memoryIndex(d.Memories, id)
		if i < 0 {
			return ErrNotFound
		}

		removed := d.Memories[i].File
		d.Memories = slices.Delete(d.Memories, i, i+1)
		gone = release(d, removed)

		return nil
	})
	if err != nil {
		return nil, err
	}

	s.drop(gone)

	return after, nil
}

// ClearMemories removes every photo from the collage.
func (s *Service) ClearMemories() error {
	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	var gone released

	_, err := s.updateMemories(func(d *store.Data) error {
		files := make([]string, 0, len(d.Memories))
		for _, m := range d.Memories {
			files = append(files, m.File)
		}

		d.Memories = []store.Memory{}
		gone = release(d, files...)

		return nil
	})
	if err != nil {
		return err
	}

	s.drop(gone)

	return nil
}

// Memory opens a photo of the collage at size. Only stored names are opened:
// id never reaches the file system.
func (s *Service) Memory(id string, size Size) (*os.File, error) {
	memories := s.store.Get().Memories

	i := memoryIndex(memories, id)
	if i < 0 {
		return nil, ErrNotFound
	}

	return s.openPhotoAs(memories[i].File, size)
}

// VisitorMemory opens a photo of the collage at size, if the calendar shows
// it.
func (s *Service) VisitorMemory(id string, size Size) (*os.File, error) {
	if s.store.Get().Settings.Background != store.BackgroundCollage {
		return nil, ErrNotFound
	}

	return s.Memory(id, size)
}
