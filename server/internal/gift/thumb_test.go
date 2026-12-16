package gift

import (
	"bytes"
	"errors"
	"image"
	"image/jpeg"
	"os"
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/store"
	"github.com/joakim-ribier/quarante/server/internal/thumb"
)

// photoOf is a valid w x h JPEG.
func photoOf(t *testing.T, w, h int) []byte {
	t.Helper()

	var img bytes.Buffer
	if err := jpeg.Encode(&img, image.NewRGBA(image.Rect(0, 0, w, h)), nil); err != nil {
		t.Fatal(err)
	}

	return img.Bytes()
}

// addMemory adds a w x h photo to the collage and returns it.
func addMemory(t *testing.T, s *Service, w, h int) MemoryView {
	t.Helper()

	after, err := s.AddMemory(Upload{Photo: photoOf(t, w, h)}, MemoryMeta{})
	if err != nil {
		t.Fatal(err)
	}

	return after[len(after)-1]
}

// width reads the width of the JPEG open gives, and closes it.
func width(t *testing.T, open func() (*os.File, error)) int {
	t.Helper()

	f, err := open()
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close() //nolint:errcheck // read only

	cfg, err := jpeg.DecodeConfig(f)
	if err != nil {
		t.Fatal(err)
	}

	return cfg.Width
}

func memoryFile(t *testing.T, s *Service, id string) string {
	t.Helper()

	for _, m := range s.store.Get().Memories {
		if photoID(m.File) == id {
			return m.File
		}
	}

	t.Fatalf("no memory %s", id)

	return ""
}

func TestThumb_MadeWhenStored(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)

	m := addMemory(t, s, 1200, 900)
	if !m.HasThumb {
		t.Error("a photo stored without its thumbnail")
	}

	if got := width(t, func() (*os.File, error) { return s.Memory(m.ID, Thumb) }); got != thumb.Side {
		t.Errorf("thumbnail %d px wide, want %d", got, thumb.Side)
	}

	if got := width(t, func() (*os.File, error) { return s.Memory(m.ID, Whole) }); got != 1200 {
		t.Errorf("whole photo %d px wide, want 1200", got)
	}
}

func TestThumb_MadeWhenAsked(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)

	m := addMemory(t, s, 1200, 900)
	if err := s.thumbs.Remove(memoryFile(t, s, m.ID)); err != nil {
		t.Fatal(err)
	}

	if s.Memories()[0].HasThumb {
		t.Fatal("a thumbnail still there once removed")
	}

	if got := width(t, func() (*os.File, error) { return s.Memory(m.ID, Thumb) }); got != thumb.Side {
		t.Errorf("thumbnail asked for: %d px wide, want %d", got, thumb.Side)
	}

	if !s.Memories()[0].HasThumb {
		t.Error("a thumbnail made when asked for is not kept")
	}
}

func TestThumb_GoesWithItsPhoto(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)

	m := addMemory(t, s, 800, 600)
	file := memoryFile(t, s, m.ID)

	if _, err := s.DeleteMemory(m.ID); err != nil {
		t.Fatal(err)
	}

	if s.thumbs.Has(file) {
		t.Error("the thumbnail of a photo gone is left behind")
	}

	if _, err := s.Memory(m.ID, Thumb); !errors.Is(err, ErrNotFound) {
		t.Errorf("thumbnail of a photo gone: got %v, want ErrNotFound", err)
	}
}

func TestThumb_WithoutItsFolder(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)

	// As when the cache cannot be written: the photos are sent whole.
	if err := s.thumbs.Close(); err != nil {
		t.Fatal(err)
	}

	s.thumbs = nil

	m := addMemory(t, s, 800, 600)
	if m.HasThumb {
		t.Error("a thumbnail with no folder for it")
	}

	if got := width(t, func() (*os.File, error) { return s.Memory(m.ID, Thumb) }); got != 800 {
		t.Errorf("without thumbnails: %d px wide, want the whole photo's 800", got)
	}

	s.MakeMissingThumbs()
}

func TestMakeMissingThumbs(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	m := addMemory(t, s, 800, 600)

	if _, err := s.MakeSouvenir(1, photoOf(t, 1080, 1350), nil); err != nil {
		t.Fatal(err)
	}

	// As the photos stored before thumbnails, or a cache emptied.
	files := shownSmall(s.store.Get())
	if len(files) != 2 {
		t.Fatalf("shown small: %v, want the memory and the souvenir", files)
	}

	for _, f := range files {
		if err := s.thumbs.Remove(f); err != nil {
			t.Fatal(err)
		}
	}

	s.MakeMissingThumbs()

	for _, f := range files {
		if !s.thumbs.Has(f) {
			t.Errorf("%s has no thumbnail", f)
		}
	}

	if !s.Memories()[0].HasThumb {
		t.Errorf("memory %s: no thumbnail", m.ID)
	}

	if got := width(t, func() (*os.File, error) { return s.VisitorSouvenir(1, Thumb) }); got != 320 {
		t.Errorf("souvenir's thumbnail %d px wide, want 320", got)
	}
}

func TestShownSmall_NoSouvenirNoPhoto(t *testing.T) {
	t.Parallel()

	d := store.Data{Cases: []store.Case{{N: 1}}}
	if got := shownSmall(d); len(got) != 0 {
		t.Errorf("shown small: %v, want none", got)
	}
}
