package gift

import (
	"errors"
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

func TestMakeSouvenir_OnceForAll(t *testing.T) {
	t.Parallel()

	s := opened(t, func(d *store.Data) {
		write(d, 2, dueDate, giftTitle, true) // ready, not opened yet
	})

	c, err := s.MakeSouvenir(1, tinyJPEG(t), nil)
	if err != nil {
		t.Fatal(err)
	}

	made := c.Content.Reply.Souvenir
	if made == nil || !made.At.Equal(testNow) {
		t.Fatalf("souvenir = %+v, want one made at %v", made, testNow)
	}

	f, err := s.VisitorSouvenir(1, Whole)
	if err != nil {
		t.Fatal(err)
	}

	_ = f.Close()

	if _, _, err := s.KeptSouvenir(1); !hasStateCode(err, apierr.MailAddressMissing) {
		t.Errorf("souvenir to mail without her address = %v, want %s", err, apierr.MailAddressMissing)
	}

	if _, err := s.SetMailTo(visitorAddress); err != nil {
		t.Fatal(err)
	}

	picture, at, err := s.KeptSouvenir(1)
	if err != nil || len(picture) == 0 || !at.Equal(testNow) {
		t.Errorf("kept souvenir = %d bytes at %v (%v), want it and its time", len(picture), at, err)
	}

	if _, err := s.MakeSouvenir(1, tinyJPEG(t), nil); !hasStateCode(err, apierr.SouvenirAlreadyMade) {
		t.Errorf("a second souvenir = %v, want %s", err, apierr.SouvenirAlreadyMade)
	}

	if d := s.store.Get(); *d.Case(1).Reply.Souvenir != *made {
		t.Errorf("souvenir after a second = %+v, want the first kept", d.Case(1).Reply.Souvenir)
	}

	if _, err := s.MakeSouvenir(2, tinyJPEG(t), nil); !errors.Is(err, ErrNotFound) {
		t.Errorf("souvenir of a case not opened = %v, want ErrNotFound", err)
	}
}

func TestMakeSouvenir_GoesWithTheCaseReset(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)

	if _, err := s.MakeSouvenir(1, tinyJPEG(t), nil); err != nil {
		t.Fatal(err)
	}

	d := s.store.Get()
	file := d.Case(1).Reply.Souvenir.File

	if _, err := s.ResetCase(1); err != nil {
		t.Fatal(err)
	}

	if _, err := s.photos.Stat(file); err == nil {
		t.Errorf("souvenir %s of a reset case still on disk", file)
	}

	if _, err := s.Souvenir(1, Whole); !errors.Is(err, ErrNotFound) {
		t.Errorf("souvenir of a reset case = %v, want ErrNotFound", err)
	}
}
