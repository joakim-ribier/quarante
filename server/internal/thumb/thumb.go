// Package thumb keeps the thumbnails of the photos shown small (the collage,
// the piles): a few dozen kB each, where a photo weighs a few hundred. They
// are a cache: made again from their photo whenever they are missing.
package thumb

import (
	"bytes"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"io"
	"io/fs"
	"os"
	"sync"

	"golang.org/x/image/draw"
)

// Side is a thumbnail's longest side, in px: a polaroid of the collage is
// about 170 px wide, twice that on a sharp screen, and a little more for a
// photo zoomed in its frame.
const Side = 400

const quality = 80

// tmpSuffix marks a thumbnail being written: renamed once whole, so a
// reader never opens half of one.
const tmpSuffix = ".tmp"

// Cache is the folder of the thumbnails, each named as its photo.
type Cache struct {
	root *os.Root
	// mu makes one thumbnail at a time: the same one asked twice is made once.
	mu sync.Mutex
}

// Open opens the thumbnails' folder dir, made if missing.
func Open(dir string) (*Cache, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, fmt.Errorf("create thumbnails folder: %w", err)
	}

	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, fmt.Errorf("open thumbnails folder: %w", err)
	}

	return &Cache{root: root}, nil
}

// Close releases the folder.
func (c *Cache) Close() error {
	return c.root.Close()
}

// Has tells whether the photo name has its thumbnail.
func (c *Cache) Has(name string) bool {
	_, err := c.root.Stat(name)
	return err == nil
}

// Open opens the thumbnail of the photo name; fs.ErrNotExist without one.
func (c *Cache) Open(name string) (*os.File, error) {
	return c.root.Open(name)
}

// Make makes the thumbnail of the photo name from photo, a JPEG, unless it
// has one already.
func (c *Cache) Make(name string, photo io.Reader) error {
	c.mu.Lock()
	defer c.mu.Unlock()

	if c.Has(name) {
		return nil
	}

	img, err := jpeg.Decode(photo)
	if err != nil {
		return fmt.Errorf("read photo: %w", err)
	}

	var out bytes.Buffer
	if err := jpeg.Encode(&out, shrink(img), &jpeg.Options{Quality: quality}); err != nil {
		return fmt.Errorf("encode thumbnail: %w", err)
	}

	tmp := name + tmpSuffix
	if err := c.root.WriteFile(tmp, out.Bytes(), 0o600); err != nil {
		return fmt.Errorf("write thumbnail: %w", err)
	}

	if err := c.root.Rename(tmp, name); err != nil {
		return errors.Join(fmt.Errorf("write thumbnail: %w", err), c.remove(tmp))
	}

	return nil
}

// Remove deletes the thumbnail of the photo name, if it has one.
func (c *Cache) Remove(name string) error {
	c.mu.Lock()
	defer c.mu.Unlock()

	return c.remove(name)
}

func (c *Cache) remove(name string) error {
	if err := c.root.Remove(name); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("remove thumbnail: %w", err)
	}

	return nil
}

// shrink scales img down to Side on its longest side; a smaller one stays
// as it is.
func shrink(img image.Image) image.Image {
	b := img.Bounds()
	w, h := b.Dx(), b.Dy()

	longest := max(w, h)
	if longest <= Side {
		return img
	}

	w, h = max(1, w*Side/longest), max(1, h*Side/longest)
	out := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.BiLinear.Scale(out, out.Bounds(), img, b, draw.Src, nil)

	return out
}
