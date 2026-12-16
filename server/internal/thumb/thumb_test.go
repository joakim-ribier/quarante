package thumb

import (
	"bytes"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"io/fs"
	"path/filepath"
	"strings"
	"testing"
)

func newCache(t *testing.T) *Cache {
	t.Helper()

	c, err := Open(filepath.Join(t.TempDir(), "thumbs"))
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() { _ = c.Close() })

	return c
}

func photo(t *testing.T, w, h int) []byte {
	t.Helper()

	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for x := range w {
		img.Set(x, h/2, color.RGBA{R: 200, A: 255})
	}

	var b bytes.Buffer
	if err := jpeg.Encode(&b, img, nil); err != nil {
		t.Fatal(err)
	}

	return b.Bytes()
}

func size(t *testing.T, c *Cache, name string) (int, int) {
	t.Helper()

	f, err := c.Open(name)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close() //nolint:errcheck // read only

	cfg, err := jpeg.DecodeConfig(f)
	if err != nil {
		t.Fatal(err)
	}

	return cfg.Width, cfg.Height
}

func TestMake(t *testing.T) {
	t.Parallel()

	c := newCache(t)

	if c.Has("a.jpg") {
		t.Fatal("a thumbnail before any is made")
	}

	if err := c.Make("a.jpg", bytes.NewReader(photo(t, 1400, 1050))); err != nil {
		t.Fatal(err)
	}

	if !c.Has("a.jpg") {
		t.Fatal("no thumbnail once made")
	}

	if w, h := size(t, c, "a.jpg"); w != Side || h != 300 {
		t.Errorf("thumbnail of 1400x1050 = %dx%d, want %dx300", w, h, Side)
	}
}

func TestMake_Portrait(t *testing.T) {
	t.Parallel()

	c := newCache(t)

	if err := c.Make("p.jpg", bytes.NewReader(photo(t, 1080, 1350))); err != nil {
		t.Fatal(err)
	}

	if w, h := size(t, c, "p.jpg"); w != 320 || h != Side {
		t.Errorf("thumbnail of 1080x1350 = %dx%d, want 320x%d", w, h, Side)
	}
}

func TestMake_SmallPhotoKeepsItsSize(t *testing.T) {
	t.Parallel()

	c := newCache(t)

	if err := c.Make("s.jpg", bytes.NewReader(photo(t, 300, 200))); err != nil {
		t.Fatal(err)
	}

	if w, h := size(t, c, "s.jpg"); w != 300 || h != 200 {
		t.Errorf("thumbnail of 300x200 = %dx%d, want it as it is", w, h)
	}
}

func TestMake_Once(t *testing.T) {
	t.Parallel()

	c := newCache(t)

	if err := c.Make("a.jpg", bytes.NewReader(photo(t, 1400, 1050))); err != nil {
		t.Fatal(err)
	}

	// A thumbnail there already: the photo is not even read.
	if err := c.Make("a.jpg", strings.NewReader("not a photo")); err != nil {
		t.Errorf("second Make: %v, want nothing done", err)
	}
}

func TestMake_NotAPhoto(t *testing.T) {
	t.Parallel()

	c := newCache(t)

	if err := c.Make("x.jpg", strings.NewReader("not a photo")); err == nil {
		t.Fatal("thumbnail made of no photo")
	}

	if c.Has("x.jpg") || c.Has("x.jpg"+tmpSuffix) {
		t.Error("a file left by a failed thumbnail")
	}
}

func TestRemove(t *testing.T) {
	t.Parallel()

	c := newCache(t)

	if err := c.Make("a.jpg", bytes.NewReader(photo(t, 800, 600))); err != nil {
		t.Fatal(err)
	}

	if err := c.Remove("a.jpg"); err != nil {
		t.Fatal(err)
	}

	if _, err := c.Open("a.jpg"); !errors.Is(err, fs.ErrNotExist) {
		t.Errorf("Open after Remove: %v, want fs.ErrNotExist", err)
	}

	if err := c.Remove("a.jpg"); err != nil {
		t.Errorf("Remove of none: %v, want nothing done", err)
	}
}

func TestOpen_OutsideTheFolder(t *testing.T) {
	t.Parallel()

	c := newCache(t)

	if _, err := c.Open("../data.json"); err == nil {
		t.Error("a file opened outside the thumbnails' folder")
	}
}
