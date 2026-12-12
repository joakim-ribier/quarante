package gift

import (
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

const loveWord = "Merci, j'adore !"

func TestSetReply(t *testing.T) {
	t.Parallel()

	opened := testNow
	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, true)
		d.Case(1).OpenedAt = &opened
		write(d, 2, dueDate, giftTitle, true) // ready, not opened yet
	})

	c, err := s.SetReply(1, ReplyInput{Heart: true, Word: "  " + loveWord + " "})
	if err != nil {
		t.Fatal(err)
	}

	r := c.Content.Reply
	if !r.Heart || r.Word != loveWord || !r.At.Equal(testNow) {
		t.Errorf("reply = %+v, want a heart, %q, at %v", r, loveWord, testNow)
	}

	if _, err := s.SetReply(2, ReplyInput{Heart: true}); !errors.Is(err, ErrNotFound) {
		t.Errorf("reply to a case not opened = %v, want ErrNotFound", err)
	}

	if _, err := s.SetReply(1, ReplyInput{Word: strings.Repeat("a", maxReplyWord+1)}); !hasCode(err, apierr.FieldTooLong) {
		t.Errorf("reply too long = %v, want %s", err, apierr.FieldTooLong)
	}
}

// openedWithPhotos is a service whose case 1 is open, its reply holding
// MaxReplyPhotos photos; and that case.
func openedWithPhotos(t *testing.T) (*Service, VisitorCase) {
	t.Helper()

	opened := testNow
	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, true)
		d.Case(1).OpenedAt = &opened
	})

	var c VisitorCase

	for range MaxReplyPhotos {
		var err error
		if c, err = s.AddReplyPhoto(1, Upload{Photo: tinyJPEG(t)}, MemoryMeta{}); err != nil {
			t.Fatal(err)
		}
	}

	return s, c
}

func TestAddReplyPhoto_UpToTheMost(t *testing.T) {
	t.Parallel()

	s, c := openedWithPhotos(t)
	if got := len(c.Content.ReplyPhotoIDs); got != MaxReplyPhotos {
		t.Fatalf("%d photos, want %d", got, MaxReplyPhotos)
	}

	if _, err := s.AddReplyPhoto(1, Upload{Photo: tinyJPEG(t)}, MemoryMeta{}); !hasStateCode(err, apierr.ReplyPhotosFull) {
		t.Errorf("one photo too many = %v, want %s", err, apierr.ReplyPhotosFull)
	}

	f, err := s.VisitorReplyPhoto(1, c.Content.ReplyPhotoIDs[1])
	if err != nil {
		t.Fatalf("VisitorReplyPhoto: %v", err)
	}

	if err := f.Close(); err != nil {
		t.Fatal(err)
	}
}

func TestDeleteReplyPhoto(t *testing.T) {
	t.Parallel()

	s, c := openedWithPhotos(t)
	ids, removed := c.Content.ReplyPhotoIDs, c.Content.Reply.Photos[1].File

	after, err := s.DeleteReplyPhoto(1, ids[1])
	if err != nil {
		t.Fatal(err)
	}

	if got := after.Content.ReplyPhotoIDs; !slices.Equal(got, []string{ids[0], ids[2]}) {
		t.Errorf("photos after removing the second = %v, want %v and %v", got, ids[0], ids[2])
	}

	// The collage shows it still: it stays.
	if _, err := s.photos.Stat(removed); err != nil {
		t.Errorf("removed reply photo, still in the collage, gone from disk (%v)", err)
	}

	if _, err := s.ReplyPhoto(1, ids[1]); !errors.Is(err, ErrNotFound) {
		t.Errorf("ReplyPhoto after delete = %v, want ErrNotFound", err)
	}

	if _, err := s.ReplyPhoto(1, "../data"); !errors.Is(err, ErrNotFound) {
		t.Errorf("ReplyPhoto of a name not stored = %v, want ErrNotFound", err)
	}
}

func TestSetReplyPhotoCrop(t *testing.T) {
	t.Parallel()

	s, c := openedWithPhotos(t)
	id := c.Content.ReplyPhotoIDs[2]
	crop := store.Crop{X: 10, Y: -5, Zoom: 1.5, Rotation: 90}

	after, err := s.SetReplyPhotoCrop(1, id, crop)
	if err != nil {
		t.Fatal(err)
	}

	if got := after.Content.Reply.Photos[2].Crop; got != crop {
		t.Errorf("crop = %+v, want %+v", got, crop)
	}

	if _, err := s.SetReplyPhotoCrop(1, id, store.Crop{Zoom: 0.5}); !hasCode(err, apierr.CropInvalid) {
		t.Errorf("crop zoomed out = %v, want %s", err, apierr.CropInvalid)
	}

	if _, err := s.SetReplyPhotoCrop(1, "nope", crop); !errors.Is(err, ErrNotFound) {
		t.Errorf("crop of an unknown photo = %v, want ErrNotFound", err)
	}
}
