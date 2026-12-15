package gift

import (
	"bytes"
	"errors"
	"fmt"
	"image/jpeg"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

const (
	// MaxPhotoBytes is the largest photo accepted.
	MaxPhotoBytes = 8 << 20
	maxPhotoSide  = 4096
)

// photoID identifies a photo file in URLs: its name without extension.
func photoID(file string) string {
	return strings.TrimSuffix(file, filepath.Ext(file))
}

// SetPhoto stores a new photo for case n, whole and centred in its frame;
// the previous one goes, unless something else shows it. A case's photo is
// only for its case: no original kept, not in the collage.
func (s *Service) SetPhoto(n int, up Upload) (AdminCase, error) {
	up.Original = nil

	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	st, err := s.storeUpload(strconv.Itoa(n), up)
	if err != nil {
		return AdminCase{}, err
	}

	var gone released

	c, err := s.changeIn(n, func(d *store.Data, c *store.Case) error {
		previous := c.Photo
		c.Photo, c.PhotoCrop = st.photo, store.Centered
		recordOriginal(d, st)
		gone = release(d, previous)

		return nil
	})
	if err != nil {
		return AdminCase{}, errors.Join(err, s.forget(st))
	}

	s.drop(gone)

	return c, nil
}

// SetPhotoCrop frames the photo of case n.
func (s *Service) SetPhotoCrop(n int, crop store.Crop) (AdminCase, error) {
	if err := checkCrop(crop); err != nil {
		return AdminCase{}, err
	}

	return s.change(n, func(c *store.Case) error {
		if c.Photo == "" {
			return ErrNotFound
		}

		c.PhotoCrop = crop

		return nil
	})
}

// DeletePhoto takes the photo away from case n; its files go unless
// something else shows it.
func (s *Service) DeletePhoto(n int) (AdminCase, error) {
	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	var gone released

	c, err := s.changeIn(n, func(d *store.Data, c *store.Case) error {
		previous := c.Photo
		c.Photo = ""
		gone = release(d, previous)

		return nil
	})
	if err != nil {
		return AdminCase{}, err
	}

	s.drop(gone)

	return c, nil
}

// Photo opens the photo of case n, whatever its state.
func (s *Service) Photo(n int) (*os.File, error) {
	d := s.store.Get()

	c := d.Case(n)
	if c == nil {
		return nil, ErrNotFound
	}

	return s.openPhoto(c.Photo)
}

// savePhoto checks a photo sent by the admin's page (which shrinks it: here
// it is only checked to be a JPEG, not too big) and writes
// it under a new name starting with prefix. It returns the file name.
func (s *Service) savePhoto(prefix string, photo []byte) (string, error) {
	if err := checkPhoto(photo); err != nil {
		return "", err
	}

	suffix, err := store.RandomToken(6)
	if err != nil {
		return "", fmt.Errorf("name photo: %w", err)
	}

	name := prefix + "-" + suffix + ".jpg"
	if err := s.photos.WriteFile(name, photo, 0o600); err != nil {
		return "", fmt.Errorf("write photo: %w", err)
	}

	s.thumbStored(name)

	return name, nil
}

func checkPhoto(photo []byte) error {
	if len(photo) > MaxPhotoBytes {
		return overMax(apierr.PhotoTooBig, MaxPhotoBytes>>20)
	}

	if http.DetectContentType(photo) != "image/jpeg" {
		return &InputError{Code: apierr.PhotoNotJPEG}
	}

	cfg, err := jpeg.DecodeConfig(bytes.NewReader(photo))
	if err != nil || cfg.Width > maxPhotoSide || cfg.Height > maxPhotoSide {
		return &InputError{Code: apierr.PhotoInvalid}
	}

	return nil
}

// openPhoto opens a stored photo by file name; the root keeps it inside the
// photos folder.
func (s *Service) openPhoto(name string) (*os.File, error) {
	if name == "" {
		return nil, ErrNotFound
	}

	f, err := s.photos.Open(name)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, ErrNotFound
	}

	if err != nil {
		return nil, fmt.Errorf("open photo: %w", err)
	}

	return f, nil
}

// dropPhoto removes a photo nothing uses any more. The change it follows is
// saved already, so a failure only leaves a stray file: logged, not returned.
func (s *Service) dropPhoto(name string) {
	if err := s.removePhoto(name); err != nil {
		s.log.Warn("photo left behind", "file", name, "error", err)
	}
}

// removePhoto deletes a stored photo, and its thumbnail; no name, nothing
// to do.
func (s *Service) removePhoto(name string) error {
	if name == "" {
		return nil
	}

	if err := s.photos.Remove(name); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("remove photo: %w", err)
	}

	return s.removeThumb(name)
}
