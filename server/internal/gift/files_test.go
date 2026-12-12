package gift

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// oldMemory is a photo of the collage sent before originals were kept.
const oldMemory = "memory-old.jpg"

// original is a photo as picked, told apart by mark.
func original(t *testing.T, mark byte) []byte {
	t.Helper()
	return append(tinyJPEG(t), mark)
}

func sourceOf(b []byte) string {
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:])
}

func (s *Service) hasFile(t *testing.T, root, name string) bool {
	t.Helper()

	r := s.photos
	if root == "originals" {
		r = s.originals
	}

	_, err := r.Stat(name)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		t.Fatal(err)
	}

	return err == nil
}

// opened is a service whose case 1 is open, to take her reply; setup
// prepares the rest (nil: nothing).
func opened(t *testing.T, setup func(d *store.Data)) *Service {
	t.Helper()

	at := testNow

	return newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, true)
		d.Case(1).OpenedAt = &at

		if setup != nil {
			setup(d)
		}
	})
}

func TestFiles_SharedByHerReplyAndTheCollage(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	orig := original(t, 1)
	up := Upload{Photo: tinyJPEG(t), Original: orig}

	c, err := s.AddReplyPhoto(1, up, MemoryMeta{})
	if err != nil {
		t.Fatal(err)
	}

	photo, kept := sourceOf(orig)+".jpg", sourceOf(orig)+".jpg"
	memories := s.Memories()

	if c.Content.Reply.Photos[0].File != photo || len(memories) != 1 || s.store.Get().Originals[photo] != kept {
		t.Fatalf("reply %+v, collage %+v: want one file %s, its original kept", c.Content.Reply.Photos, memories, photo)
	}

	if _, err := s.DeleteReplyPhoto(1, c.Content.ReplyPhotoIDs[0]); err != nil {
		t.Fatal(err)
	}

	if !s.hasFile(t, "photos", photo) || !s.hasFile(t, "originals", kept) {
		t.Fatal("the collage still shows the photo: its files must stay")
	}

	if _, err := s.DeleteMemory(memories[0].ID); err != nil {
		t.Fatal(err)
	}

	if s.hasFile(t, "photos", photo) || s.hasFile(t, "originals", kept) || len(s.store.Get().Originals) != 0 {
		t.Error("nothing shows the photo any more: its files must go")
	}
}

func TestSetPhoto_OnlyForItsCase(t *testing.T) {
	t.Parallel()

	s := newService(t, nil)

	c, err := s.SetPhoto(1, Upload{Photo: tinyJPEG(t), Original: original(t, 8)})
	if err != nil {
		t.Fatal(err)
	}

	d := s.store.Get()
	if len(d.Originals) != 0 || len(d.Memories) != 0 || len(s.Library()) != 0 {
		t.Errorf("case photo %s: kept an original (%v), joined the collage or the album", c.Photo, d.Originals)
	}
}

func TestAddReplyPhoto_ReusesAMemorySentBeforeOriginals(t *testing.T) {
	t.Parallel()

	orig := original(t, 2)
	s := opened(t, func(d *store.Data) {
		d.Memories = []store.Memory{{File: oldMemory, Crop: store.Centered, Source: sourceOf(orig)}}
	})

	if err := s.photos.WriteFile(oldMemory, tinyJPEG(t), 0o600); err != nil {
		t.Fatal(err)
	}

	c, err := s.AddReplyPhoto(1, Upload{Photo: tinyJPEG(t), Original: orig}, MemoryMeta{})
	if err != nil {
		t.Fatal(err)
	}

	if got := c.Content.Reply.Photos[0].File; got != oldMemory || len(s.Memories()) != 1 {
		t.Errorf("photo %q, %d memories: want the memory's file, and it alone", got, len(s.Memories()))
	}

	if _, err := s.AddMemory(Upload{Photo: tinyJPEG(t), Original: orig}, MemoryMeta{}); !errors.Is(err, errDuplicateMemory) {
		t.Errorf("the same photo again in the collage = %v, want errDuplicateMemory", err)
	}
}

func TestAttachOriginal_TellsTheMemoryAgain(t *testing.T) {
	t.Parallel()

	s := newService(t, func(d *store.Data) {
		d.Memories = []store.Memory{{File: oldMemory, Crop: store.Centered}}
	})

	if err := s.photos.WriteFile(oldMemory, tinyJPEG(t), 0o600); err != nil {
		t.Fatal(err)
	}

	orig := original(t, 5)
	if err := s.AttachOriginal("memory-old", orig); err != nil {
		t.Fatal(err)
	}

	if _, err := s.AddMemory(Upload{Photo: tinyJPEG(t), Original: orig}, MemoryMeta{}); !errors.Is(err, errDuplicateMemory) {
		t.Errorf("the same photo again in the collage = %v, want errDuplicateMemory", err)
	}
}

func TestNew_FillsTheSourcesKnown(t *testing.T) {
	t.Parallel()

	sum := sourceOf([]byte("original"))
	s := newService(t, func(d *store.Data) {
		d.Memories = []store.Memory{{File: oldMemory}, {File: "memory-other.jpg"}}
		d.Originals = map[string]string{oldMemory: sum + ".heic"}
	})

	if got := s.store.Get().Memories; got[0].Source != sum || got[1].Source != "" {
		t.Errorf("sources = %q, %q; want %q, none", got[0].Source, got[1].Source, sum)
	}
}

func TestAddReplyPhoto_TwiceTheSame(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	up := Upload{Photo: tinyJPEG(t), Original: original(t, 3)}

	if _, err := s.AddReplyPhoto(1, up, MemoryMeta{}); err != nil {
		t.Fatal(err)
	}

	if _, err := s.AddReplyPhoto(1, up, MemoryMeta{}); !hasStateCode(err, apierr.ReplyPhotoDuplicate) {
		t.Errorf("the same photo twice in a reply = %v, want %s", err, apierr.ReplyPhotoDuplicate)
	}

	if !s.hasFile(t, "originals", sourceOf(up.Original)+".jpg") {
		t.Error("refusing it again removed the files the first one uses")
	}
}

func TestAddReplyPhoto_JoinsTheCollage(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	mine := Upload{Photo: tinyJPEG(t), Original: original(t, 6)}
	hers := Upload{Photo: tinyJPEG(t), Original: original(t, 7)}

	if _, err := s.AddMemory(mine, MemoryMeta{}); err != nil {
		t.Fatal(err)
	}

	// One the collage has already, and a new one with its day and a wrong
	// position: hers stays, without the position.
	if _, err := s.AddReplyPhoto(1, mine, MemoryMeta{}); err != nil {
		t.Fatal(err)
	}

	c, err := s.AddReplyPhoto(1, hers, MemoryMeta{TakenAt: "2026-06-01", Position: &Position{Lat: 500}})
	if err != nil {
		t.Fatal(err)
	}

	memories := s.store.Get().Memories
	if len(memories) != 2 || memories[1].Source != sourceOf(hers.Original) {
		t.Fatalf("collage = %+v: want mine, then hers", memories)
	}

	if memories[1].TakenAt != "" {
		t.Errorf("taken on %q: a wrong position drops the facts read", memories[1].TakenAt)
	}

	if _, err := s.DeleteReplyPhoto(1, c.Content.ReplyPhotoIDs[1]); err != nil {
		t.Fatal(err)
	}

	if len(s.store.Get().Memories) != 2 || !s.hasFile(t, "photos", memories[1].File) {
		t.Error("taken out of her reply, the photo must stay in the collage")
	}
}

func TestOriginalExt(t *testing.T) {
	t.Parallel()

	heic := append([]byte{0, 0, 0, 24}, []byte("ftypheic\x00\x00\x00\x00mif1heic")...)
	tests := []struct {
		name     string
		input    []byte
		expected string
	}{
		{name: "jpeg", input: tinyJPEG(t), expected: ".jpg"},
		{name: "png", input: []byte("\x89PNG\r\n\x1a\n0000"), expected: ".png"},
		{name: "heic", input: heic, expected: ".heic"},
		{name: "text", input: []byte("hello, not a photo"), expected: ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			got, err := originalExt(tt.input)
			if got != tt.expected || (tt.expected == "") != (err != nil) {
				t.Errorf("originalExt = %q, %v; want %q", got, err, tt.expected)
			}
		})
	}
}

func TestAttachOriginal_AndTheZip(t *testing.T) {
	t.Parallel()

	s := newService(t, nil)

	var memories []MemoryView

	for range 3 {
		var err error
		if memories, err = s.AddMemory(Upload{Photo: tinyJPEG(t)}, MemoryMeta{}); err != nil {
			t.Fatal(err)
		}
	}

	// The first and the last: the same photo, sent twice before photos were
	// kept once.
	orig := original(t, 4)
	for _, id := range []string{memories[0].ID, memories[2].ID} {
		if err := s.AttachOriginal(id, orig); err != nil {
			t.Fatal(err)
		}
	}

	if err := s.AttachOriginal("not-shown", orig); !errors.Is(err, ErrNotFound) {
		t.Errorf("original for a photo not shown = %v, want ErrNotFound", err)
	}

	names := unzipOriginals(t, s)

	if !bytes.Equal(names["originals/001-collage.jpg"], orig) {
		t.Errorf("the original missing from the zip: %v", keys(names))
	}

	if _, ok := names["no-original/002-collage.jpg"]; !ok {
		t.Errorf("the photo without original missing from the zip: %v", keys(names))
	}

	if len(names) != 3 {
		t.Errorf("zip holds %v: want the original once, the other photo, the index", keys(names))
	}

	if !bytes.Contains(names["index.csv"], []byte("originals/001-collage.jpg;collage, collage")) {
		t.Errorf("index = %q", names["index.csv"])
	}
}

// unzipOriginals reads the zip of s's originals: each file's content, by
// name.
func unzipOriginals(t *testing.T, s *Service) map[string][]byte {
	t.Helper()

	var zipped bytes.Buffer
	if err := s.WriteOriginals(&zipped); err != nil {
		t.Fatal(err)
	}

	z, err := zip.NewReader(bytes.NewReader(zipped.Bytes()), int64(zipped.Len()))
	if err != nil {
		t.Fatal(err)
	}

	names := map[string][]byte{}

	for _, f := range z.File {
		r, err := f.Open()
		if err != nil {
			t.Fatal(err)
		}

		b, err := io.ReadAll(r)
		if err != nil {
			t.Fatal(err)
		}

		names[f.Name] = b
	}

	return names
}

func keys(m map[string][]byte) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}

	return out
}
