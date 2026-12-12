package gift

import (
	"archive/zip"
	"crypto/sha256"
	"encoding/csv"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"

	"github.com/joakim-ribier/quarante/server/internal/store"
)

// The originals, for the album at the end: each photo of her replies and of
// the collage, as it was picked (a case's photo is only for its case). Photos sent before they were kept get theirs back by hand
// (AttachOriginal); all of them leave in one zip.

// Use is where a photo of the album shows: one of her photos of the moment,
// or a photo of the collage.
type Use struct {
	Kind UseKind
	// N is the case, for a reply's photo.
	N int
}

// UseKind is what a photo is to where it shows.
type UseKind string

// The places a photo shows.
const (
	UseReply  UseKind = "reply"
	UseMemory UseKind = "memory"
)

// LibraryPhoto is one photo file, wherever it shows.
type LibraryPhoto struct {
	// ID names it in URLs, as PhotoID.
	ID   string
	Uses []Use
	// Source is the original's SHA-256, when known: a photo of the collage
	// recorded it before originals were kept.
	Source      string
	HasOriginal bool
}

// Library lists the photos of the album, in its order: her photos, case by
// case, then the collage.
func (s *Service) Library() []LibraryPhoto {
	return library(s.store.Get())
}

func library(d store.Data) []LibraryPhoto {
	var out []LibraryPhoto

	add := func(file string, u Use, source string) {
		if file == "" {
			return
		}

		i := slices.IndexFunc(out, func(p LibraryPhoto) bool { return p.ID == photoID(file) })
		if i < 0 {
			_, hasOriginal := d.Originals[file]
			out = append(out, LibraryPhoto{ID: photoID(file), HasOriginal: hasOriginal})
			i = len(out) - 1
		}

		out[i].Uses = append(out[i].Uses, u)
		if out[i].Source == "" {
			out[i].Source = source
		}
	}

	for _, c := range d.Cases {
		for _, p := range c.Reply.Photos {
			add(p.File, Use{Kind: UseReply, N: c.N}, "")
		}
	}

	for _, m := range d.Memories {
		add(m.File, Use{Kind: UseMemory}, m.Source)
	}

	return out
}

// fileOfID is the photo file of the album id names: id never reaches the
// file system.
func fileOfID(d store.Data, id string) (string, bool) {
	for _, c := range d.Cases {
		for _, p := range c.Reply.Photos {
			if photoID(p.File) == id {
				return p.File, true
			}
		}
	}

	for _, m := range d.Memories {
		if photoID(m.File) == id {
			return m.File, true
		}
	}

	return "", false
}

// LibraryFile opens the photo id of the album, wherever it shows: for the
// admin.
func (s *Service) LibraryFile(id string) (*os.File, error) {
	file, ok := fileOfID(s.store.Get(), id)
	if !ok {
		return nil, ErrNotFound
	}

	return s.openPhoto(file)
}

// AttachOriginal keeps original as the original of the photo id, sent before
// originals were kept; one it had goes, unless another photo has it. A photo
// of the collage sent before fingerprints were kept takes the original's: the
// same photo sent again is then told apart.
func (s *Service) AttachOriginal(id string, original []byte) error {
	ext, err := originalExt(original)
	if err != nil {
		return err
	}

	s.filesMu.Lock()
	defer s.filesMu.Unlock()

	photo, ok := fileOfID(s.store.Get(), id)
	if !ok {
		return ErrNotFound
	}

	sum := sha256.Sum256(original)
	source := hex.EncodeToString(sum[:])
	name := source + ext

	isNew, err := s.writeOnce(s.originals, name, original)
	if err != nil {
		return err
	}

	var gone released

	err = s.store.Update(func(d *store.Data) error {
		if !isUsed(d, photo) {
			return ErrNotFound
		}

		previous, had := d.Originals[photo]
		recordOriginal(d, stored{photo: photo, original: name})

		for i := range d.Memories {
			if m := &d.Memories[i]; m.File == photo && m.Source == "" {
				m.Source = source
			}
		}

		if had && previous != name && !slices.Contains(mapsValues(d.Originals), previous) {
			gone.originals = append(gone.originals, previous)
		}

		return nil
	})
	if err != nil {
		return errors.Join(err, s.forget(stored{original: name, isNewOriginal: isNew}))
	}

	s.drop(gone)
	s.log.Info("original attached", "photo", id)

	return nil
}

// fillSources gives the photos of the collage sent before fingerprints were
// kept the one of their original, when it is known since: named after it.
func fillSources(d *store.Data) error {
	for i := range d.Memories {
		m := &d.Memories[i]
		if original, ok := d.Originals[m.File]; ok && m.Source == "" {
			m.Source = strings.TrimSuffix(original, filepath.Ext(original))
		}
	}

	return nil
}

// WriteOriginals writes a zip of every photo shown, once each, named after
// where it shows first: its original, or the photo of the pages for one
// sent before originals were kept (then in "no-original/"). An index
// lists where each shows. Two photos with one original (the same photo sent
// twice before photos were kept once) share its file.
func (s *Service) WriteOriginals(w io.Writer) error {
	d := s.store.Get()
	z := zip.NewWriter(w)

	index := [][]string{{"file", "shows in"}}
	// The index row of each original zipped already.
	rowOf := map[string]int{}

	for _, p := range library(d) {
		file, _ := fileOfID(d, p.ID)
		name := fmt.Sprintf("%03d-%s", len(index), useSlug(p.Uses[0]))

		if row, ok := rowOf[d.Originals[file]]; ok {
			index[row][1] += ", " + usesText(p.Uses)
			continue
		}

		var path string

		var err error

		if original, ok := d.Originals[file]; ok {
			path = "originals/" + name + filepath.Ext(original)
			err = s.zipFile(z, s.originals, original, path)
		} else {
			path = "no-original/" + name + filepath.Ext(file)
			err = s.zipFile(z, s.photos, file, path)
		}

		if errors.Is(err, fs.ErrNotExist) {
			s.log.Warn("photo missing from the zip", "file", file)
			continue
		}

		if err != nil {
			return err
		}

		if original, ok := d.Originals[file]; ok {
			rowOf[original] = len(index)
		}

		index = append(index, []string{path, usesText(p.Uses)})
	}

	if err := writeIndex(z, index); err != nil {
		return err
	}

	return z.Close()
}

// zipFile copies name from root into z as path, stored as it is: photos
// are compressed already.
func (s *Service) zipFile(z *zip.Writer, root *os.Root, name, path string) error {
	f, err := root.Open(name)
	if err != nil {
		return err
	}
	defer s.closeFile(f, name)

	out, err := z.CreateHeader(&zip.FileHeader{Name: path, Method: zip.Store})
	if err != nil {
		return fmt.Errorf("zip %s: %w", path, err)
	}

	if _, err := io.Copy(out, f); err != nil {
		return fmt.Errorf("zip %s: %w", path, err)
	}

	return nil
}

func (s *Service) closeFile(f io.Closer, name string) {
	if err := f.Close(); err != nil {
		s.log.Warn("close file", "file", name, "error", err)
	}
}

func writeIndex(z *zip.Writer, rows [][]string) error {
	out, err := z.Create("index.csv")
	if err != nil {
		return fmt.Errorf("zip index: %w", err)
	}

	cw := csv.NewWriter(out)
	cw.Comma = ';'

	if err := cw.WriteAll(rows); err != nil {
		return fmt.Errorf("zip index: %w", err)
	}

	return nil
}

// useSlug names a file after a use: box-05-moment, collage.
func useSlug(u Use) string {
	switch u.Kind {
	case UseReply:
		return fmt.Sprintf("box-%02d-moment", u.N)
	case UseMemory:
		return "collage"
	default:
		return "photo"
	}
}

// usesText says where a photo shows: "box 5 reply, collage".
func usesText(uses []Use) string {
	parts := make([]string, 0, len(uses))
	for _, u := range uses {
		switch u.Kind {
		case UseReply:
			parts = append(parts, "box "+strconv.Itoa(u.N)+" reply")
		case UseMemory:
			parts = append(parts, "collage")
		}
	}

	return strings.Join(parts, ", ")
}
