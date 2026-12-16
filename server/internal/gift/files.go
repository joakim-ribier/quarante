package gift

import (
	"errors"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"slices"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// The photo files. Each photo is kept twice: shrunk by the browser for the
// pages (photos/), and as it was picked, for an album (originals/). Sent
// with its original, a photo is named after the original's SHA-256: the
// same photo sent again, for another case or a reply, reuses its files.
// Only the framing belongs to each use. A file goes once nothing uses it.

// MaxOriginalBytes is the largest original accepted: a phone's photo, as
// picked.
const MaxOriginalBytes = 40 << 20

// Upload is a photo as the browser sends it: shrunk for the pages, and the
// original as picked (nil when the browser sent none).
type Upload struct {
	Photo    []byte
	Original []byte
}

// stored names what an upload left on disk: the photo, its original (empty
// without), and which of them were written for it (else reused).
type stored struct {
	photo, original           string
	isNewPhoto, isNewOriginal bool
}

// storeUpload checks an upload and writes its files, or finds them stored
// already. Its caller holds filesMu, and records the photo in the data, with
// recordOriginal; on failure, it drops what was written (forget).
func (s *Service) storeUpload(prefix string, up Upload) (stored, error) {
	if err := checkPhoto(up.Photo); err != nil {
		return stored{}, err
	}

	if up.Original == nil {
		name, err := s.savePhoto(prefix, up.Photo)
		return stored{photo: name, isNewPhoto: true}, err
	}

	ext, err := originalExt(up.Original)
	if err != nil {
		return stored{}, err
	}

	source := originalSource(up)
	original := source + ext

	// A memory sent before photos were named so keeps its old name: found
	// by the fingerprint it recorded.
	photo := source + ".jpg"
	if m := memoryOfSource(s.store.Get().Memories, source); m != nil {
		photo = m.File
	}

	st := stored{photo: photo, original: original}

	if st.isNewPhoto, err = s.writeOnce(s.photos, photo, up.Photo); err != nil {
		return stored{}, err
	}

	if st.isNewOriginal, err = s.writeOnce(s.originals, original, up.Original); err != nil {
		return stored{}, errors.Join(err, s.forget(st))
	}

	s.thumbStored(photo)

	return st, nil
}

// writeOnce writes name in root unless it is there already; whether it
// wrote it.
func (s *Service) writeOnce(root *os.Root, name string, data []byte) (bool, error) {
	if _, err := root.Stat(name); err == nil {
		return false, nil
	} else if !errors.Is(err, fs.ErrNotExist) {
		return false, fmt.Errorf("look for %s: %w", name, err)
	}

	if err := root.WriteFile(name, data, 0o600); err != nil {
		return false, fmt.Errorf("write %s: %w", name, err)
	}

	return true, nil
}

// forget removes the files an upload wrote, when what follows failed. Files
// it reused stay: something else uses them.
func (s *Service) forget(st stored) error {
	var errs []error

	if st.isNewPhoto {
		errs = append(errs, s.removePhoto(st.photo))
	}

	if st.isNewOriginal {
		if err := s.originals.Remove(st.original); err != nil && !errors.Is(err, fs.ErrNotExist) {
			errs = append(errs, fmt.Errorf("remove original: %w", err))
		}
	}

	return errors.Join(errs...)
}

// recordOriginal links a stored photo to its original in d.
func recordOriginal(d *store.Data, st stored) {
	if st.original == "" {
		return
	}

	if d.Originals == nil {
		d.Originals = map[string]string{}
	}

	d.Originals[st.photo] = st.original
}

// released are files nothing uses any more, gone from the data: removed
// from disk once it is saved.
type released struct {
	photos, originals []string
}

// release frees, in d, those of photos nothing uses any more: their link
// to an original goes, and the original too when no other photo has it.
// Called in the update that let them go; drop removes them after.
func release(d *store.Data, photos ...string) released {
	var r released

	for _, p := range photos {
		if p == "" || isUsed(d, p) || slices.Contains(r.photos, p) {
			continue
		}

		r.photos = append(r.photos, p)

		original, ok := d.Originals[p]
		if !ok {
			continue
		}

		delete(d.Originals, p)

		if !slices.Contains(mapsValues(d.Originals), original) {
			r.originals = append(r.originals, original)
		}
	}

	return r
}

// drop removes released files. The change that freed them is saved
// already, so a failure only leaves a stray file: logged, not returned.
func (s *Service) drop(r released) {
	for _, p := range r.photos {
		s.dropPhoto(p)
	}

	for _, o := range r.originals {
		if err := s.originals.Remove(o); err != nil && !errors.Is(err, fs.ErrNotExist) {
			s.log.Warn("original left behind", "file", o, "error", err)
		}
	}
}

// isUsed tells whether a case, a reply, a souvenir's recipe or the collage
// shows photo: one a recipe lays stays, to draw the souvenir again.
func isUsed(d *store.Data, photo string) bool {
	for _, c := range d.Cases {
		if c.Photo == photo || slices.ContainsFunc(c.Reply.Photos, func(p store.ReplyPhoto) bool { return p.File == photo }) || inRecipe(c, photo) {
			return true
		}
	}

	return slices.ContainsFunc(d.Memories, func(m store.Memory) bool { return m.File == photo })
}

func memoryOfSource(memories []store.Memory, source string) *store.Memory {
	i := slices.IndexFunc(memories, func(m store.Memory) bool { return m.Source == source })
	if i < 0 {
		return nil
	}

	return &memories[i]
}

func mapsValues(m map[string]string) []string {
	out := make([]string, 0, len(m))
	for _, v := range m {
		out = append(out, v)
	}

	return out
}

// heifBrands are the brands of an ISO file (at its bytes 8 to 12) that are
// HEIF photos: what an iPhone takes.
var heifBrands = []string{"heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"}

// originalExt checks an original is a photo, not too big, and gives the
// extension its file takes.
func originalExt(b []byte) (string, error) {
	if len(b) > MaxOriginalBytes {
		return "", overMax(apierr.OriginalTooBig, MaxOriginalBytes>>20)
	}

	switch http.DetectContentType(b) {
	case "image/jpeg":
		return ".jpg", nil
	case "image/png":
		return ".png", nil
	case "image/webp":
		return ".webp", nil
	}

	if len(b) >= 12 && string(b[4:8]) == "ftyp" {
		switch brand := string(b[8:12]); {
		case slices.Contains(heifBrands, brand):
			return ".heic", nil
		case brand == "avif" || brand == "avis":
			return ".avif", nil
		}
	}

	return "", &InputError{Code: apierr.OriginalFormatUnknown}
}
