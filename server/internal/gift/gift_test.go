package gift

import (
	"bytes"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"io"
	"log/slog"
	"math"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// testNow is the service's clock in these tests: 1 Feb 2027, noon in Réunion.
var testNow = time.Date(2027, time.February, 1, 12, 0, 0, 0, calendar.Location)

const (
	dueDate   = "2027-01-16" // before testNow
	laterDate = "2027-03-01" // after testNow
	giftTitle = "Fleurs"
)

// newService returns a service on a fresh calendar, with setup applied.
func newService(t *testing.T, setup func(d *store.Data)) *Service {
	t.Helper()
	dir := t.TempDir()

	st, err := store.Open(filepath.Join(dir, "data.json"))
	if err != nil {
		t.Fatal(err)
	}

	if setup != nil {
		err := st.Update(func(d *store.Data) error {
			setup(d)
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}

	folders := Folders{Photos: filepath.Join(dir, "photos"), Originals: filepath.Join(dir, "originals"), Thumbs: filepath.Join(dir, "cache", "thumbs")}
	for _, f := range []string{folders.Photos, folders.Originals} {
		if err := os.Mkdir(f, 0o700); err != nil {
			t.Fatal(err)
		}
	}

	s, err := New(st, folders, nil, func() time.Time { return testNow }, slog.New(slog.DiscardHandler))
	if err != nil {
		t.Fatal(err)
	}

	t.Cleanup(func() {
		if err := s.Close(); err != nil {
			t.Error(err)
		}
	})

	return s
}

// write fills case n.
func write(d *store.Data, n int, date, title string, active bool) {
	c := d.Case(n)
	c.Date, c.Title, c.Message, c.Active = date, title, "MSG-"+title, active
}

// hasCode tells whether err is an InputError or a StateError of code.
func hasCode(err error, code string) bool {
	if input, ok := errors.AsType[*InputError](err); ok {
		return input.Code == code
	}

	return hasStateCode(err, code)
}

// hasStateCode tells whether err is a StateError of code.
func hasStateCode(err error, code string) bool {
	state, ok := errors.AsType[*StateError](err)

	return ok && state.Code == code
}

func TestUpdateSettings(t *testing.T) {
	t.Parallel()

	s := newService(t, nil)
	valid := s.Settings()
	valid.Recipient, valid.Sender, valid.Initials = "L", "J", "LJ"

	if valid.Lang != store.LangFrench {
		t.Errorf("lang = %q, want French by default", valid.Lang)
	}

	english := valid
	english.Lang = store.LangEnglish

	if after, err := s.UpdateSettings(english); err != nil || after.Lang != store.LangEnglish {
		t.Errorf("UpdateSettings in English = %+v, %v", after, err)
	}

	german := valid
	german.Lang = "de"

	if _, err := s.UpdateSettings(german); !hasCode(err, apierr.LangInvalid) {
		t.Errorf("UpdateSettings in German = %v, want %s", err, apierr.LangInvalid)
	}

	nameless := valid
	nameless.Recipient = " "

	_, err := s.UpdateSettings(nameless)
	if input, ok := errors.AsType[*InputError](err); !ok || input.Code != apierr.FieldRequired || input.Params["field"] != "recipient" {
		t.Errorf("UpdateSettings without her name = %v, want %s of recipient", err, apierr.FieldRequired)
	}
}

func TestCalendar_NeverLeaksLockedContent(t *testing.T) {
	t.Parallel()
	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, "SECRET-READY", true)
		write(d, 2, laterDate, "SECRET-WAITING", true)
		write(d, 3, "2027-01-20", "SECRET-LATE", false)
		write(d, 4, "", "SECRET-UNDATED", false)
	})

	cal := s.Calendar()
	for _, c := range cal.Cases {
		if c.Content != nil {
			t.Errorf("case %d (%s) carries content in the calendar", c.N, c.State)
		}
	}

	if cal.Cases[0].State != calendar.Ready {
		t.Errorf("case 1: got %s, want ready", cal.Cases[0].State)
	}

	if cal.Next != laterDate {
		t.Errorf("next: got %q, want 2027-03-01 (late and undated cases give no hint)", cal.Next)
	}
}

func TestOpen(t *testing.T) {
	t.Parallel()
	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, true)
		write(d, 2, laterDate, "Plus tard", true)
	})

	first, err := s.Open(1)
	if err != nil {
		t.Fatal(err)
	}

	if first.State != calendar.Open || first.Content.Title != giftTitle || first.Content.OpenedAt == nil {
		t.Fatalf("first opening: %+v", first)
	}

	again, err := s.Open(1)
	if err != nil {
		t.Fatal(err)
	}

	if !again.Content.OpenedAt.Equal(*first.Content.OpenedAt) {
		t.Error("reopening changed the opening time")
	}

	for _, n := range []int{2, 3, 0, 41} {
		if _, err := s.Open(n); !errors.Is(err, ErrNotFound) {
			t.Errorf("Open(%d): got %v, want ErrNotFound", n, err)
		}
	}
}

func TestActivate(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name     string
		date     string
		title    string
		wantCode string // empty: activation succeeds
	}{
		{name: "title and date", date: laterDate, title: giftTitle},
		{name: "no title", date: laterDate, wantCode: apierr.TitleRequiredToActivate},
		{name: "no date", title: giftTitle, wantCode: apierr.DateRequiredToActivate},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t, func(d *store.Data) { write(d, 5, tt.date, tt.title, false) })

			c, err := s.Activate(5)
			if tt.wantCode == "" {
				if err != nil || !c.Active || c.Status != calendar.Waiting {
					t.Fatalf("got %+v, %v", c, err)
				}

				return
			}

			if !hasStateCode(err, tt.wantCode) {
				t.Fatalf("got %v, want a StateError %s", err, tt.wantCode)
			}
		})
	}
}

func TestUpdateCase_ActiveKeepsTitleAndDate(t *testing.T) {
	t.Parallel()
	s := newService(t, func(d *store.Data) { write(d, 5, laterDate, giftTitle, true) })

	for _, in := range []CaseInput{
		{Date: laterDate, Title: ""},
		{Date: "", Title: giftTitle},
	} {
		if _, err := s.UpdateCase(5, in); err == nil {
			t.Errorf("UpdateCase(%+v) on an active case: got no error", in)
		}
	}

	if _, err := s.UpdateCase(5, CaseInput{Date: "31/12/2027"}); err == nil {
		t.Error("UpdateCase with a malformed date: got no error")
	}
}

func TestDeactivate_RefusedOnceOpened(t *testing.T) {
	t.Parallel()

	s := newService(t, func(d *store.Data) { write(d, 1, dueDate, giftTitle, true) })
	if _, err := s.Open(1); err != nil {
		t.Fatal(err)
	}

	if _, err := s.Deactivate(1); err == nil {
		t.Error("Deactivate after opening: got no error")
	}
}

func TestPhoto(t *testing.T) {
	t.Parallel()
	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, true)
		write(d, 2, laterDate, "Plus tard", true)
	})

	img := tinyJPEG(t)

	if _, err := s.SetPhoto(1, Upload{Photo: []byte("not a jpeg")}); err == nil {
		t.Error("SetPhoto with text: got no error")
	}

	for _, n := range []int{1, 2} {
		if _, err := s.SetPhoto(n, Upload{Photo: img}); err != nil {
			t.Fatalf("SetPhoto(%d): %v", n, err)
		}
	}

	f, err := s.VisitorPhoto(1)
	if err != nil {
		t.Fatalf("visitor photo of a ready case: %v", err)
	}

	got, err := io.ReadAll(f)
	if err != nil || !bytes.Equal(got, img) {
		t.Errorf("visitor photo content differs (%v)", err)
	}

	if err := f.Close(); err != nil {
		t.Error(err)
	}

	if _, err := s.VisitorPhoto(2); !errors.Is(err, ErrNotFound) {
		t.Errorf("visitor photo of a locked case: got %v, want ErrNotFound", err)
	}

	before, err := s.Case(1)
	if err != nil {
		t.Fatal(err)
	}

	if _, err := s.DeletePhoto(1); err != nil {
		t.Fatal(err)
	}

	if _, err := s.photos.Stat(before.Photo); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("deleted photo still on disk (%v)", err)
	}
}

// tinyJPEG is a valid 4 x 4 JPEG.
func tinyJPEG(t *testing.T) []byte {
	t.Helper()

	var img bytes.Buffer
	if err := jpeg.Encode(&img, image.NewRGBA(image.Rect(0, 0, 4, 4)), nil); err != nil {
		t.Fatal(err)
	}

	return img.Bytes()
}

// addMemories fills the collage of s and returns the memories' ids.
func addMemories(t *testing.T, s *Service, count int) []string {
	t.Helper()

	img := tinyJPEG(t)

	var memories []MemoryView

	for range count {
		var err error
		if memories, err = s.AddMemory(Upload{Photo: img}, MemoryMeta{}); err != nil {
			t.Fatal(err)
		}
	}

	return ids(memories)
}

func ids(memories []MemoryView) []string {
	out := []string{}
	for _, m := range memories {
		out = append(out, m.ID)
	}

	return out
}

func TestAddMemory_TakenAt(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name    string
		takenAt string
		isValid bool
	}{
		{name: "dated", takenAt: "2019-07-14", isValid: true},
		{name: "undated", takenAt: "", isValid: true},
		{name: "not a day", takenAt: "2019:07:14"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t, nil)

			after, err := s.AddMemory(Upload{Photo: tinyJPEG(t)}, MemoryMeta{TakenAt: tt.takenAt})
			if !tt.isValid {
				if err == nil {
					t.Fatal("got no error")
				}

				return
			}

			if err != nil || after[0].TakenAt != tt.takenAt {
				t.Fatalf("got %+v, %v; want taken at %q", after, err, tt.takenAt)
			}
		})
	}
}

// townAt names one town, around one position.
type townAt struct{ lat, lon float64 }

func (p townAt) Nearest(lat, lon float64) string {
	if math.Abs(lat-p.lat) < 0.1 && math.Abs(lon-p.lon) < 0.1 {
		return "Cassis"
	}

	return ""
}

func (townAt) Len() int { return 1 }

func TestTowns(t *testing.T) {
	t.Parallel()
	s := newService(t, func(*store.Data) {})

	if got := s.Towns(); got != 0 {
		t.Errorf("without a list: %d towns, want 0", got)
	}

	s.places = townAt{}

	if got := s.Towns(); got != 1 {
		t.Errorf("Towns() = %d, want the list's 1", got)
	}
}

func TestAddMemory_Place(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name     string
		position *Position
		isValid  bool
		expected string
	}{
		{name: "near the town", position: &Position{Lat: 43.21, Lon: 5.54}, isValid: true, expected: "Cassis"},
		{name: "far from it", position: &Position{Lat: 48.85, Lon: 2.35}, isValid: true},
		{name: "no position", isValid: true},
		{name: "off the earth", position: &Position{Lat: 91, Lon: 5}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t, nil)
			s.places = townAt{lat: 43.21, lon: 5.54}

			after, err := s.AddMemory(Upload{Photo: tinyJPEG(t)}, MemoryMeta{Position: tt.position})
			if !tt.isValid {
				if err == nil {
					t.Fatal("got no error")
				}

				return
			}

			if err != nil || after[0].Place != tt.expected {
				t.Fatalf("got %+v, %v; want place %q", after, err, tt.expected)
			}
		})
	}
}

func TestAddMemory_Source(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)
	source := strings.Repeat("ab", 32)

	if _, err := s.AddMemory(Upload{Photo: tinyJPEG(t)}, MemoryMeta{Source: source}); err != nil {
		t.Fatal(err)
	}

	if _, err := s.AddMemory(Upload{Photo: tinyJPEG(t)}, MemoryMeta{Source: source}); !errors.Is(err, errDuplicateMemory) {
		t.Errorf("same source again: got %v, want errDuplicateMemory", err)
	}

	if _, err := s.AddMemory(Upload{Photo: tinyJPEG(t)}, MemoryMeta{Source: "not-a-hash"}); err == nil {
		t.Error("bad source: got no error")
	}

	// Without a source, nothing to compare: both are kept.
	for range 2 {
		if _, err := s.AddMemory(Upload{Photo: tinyJPEG(t)}, MemoryMeta{}); err != nil {
			t.Fatal(err)
		}
	}

	if got := len(s.Memories()); got != 3 {
		t.Errorf("got %d memories, want 3", got)
	}
}

func TestMemories_FollowBackground(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)
	memoryIDs := addMemories(t, s, 2)

	if _, err := s.VisitorMemory(memoryIDs[0], Whole); !errors.Is(err, ErrNotFound) {
		t.Errorf("visitor memory on paper background: got %v, want ErrNotFound", err)
	}

	if cal := s.Calendar(); len(cal.Memories) != 0 {
		t.Errorf("calendar on paper background lists %d memories", len(cal.Memories))
	}

	// Names and initials are required, and none by default.
	settings := s.Settings()
	settings.Recipient, settings.Sender, settings.Initials = "L", "J", "LJ"
	settings.Background = store.BackgroundCollage

	if _, err := s.UpdateSettings(settings); err != nil {
		t.Fatal(err)
	}

	f, err := s.VisitorMemory(memoryIDs[0], Whole)
	if err != nil {
		t.Fatalf("visitor memory on collage background: %v", err)
	}

	if err := f.Close(); err != nil {
		t.Error(err)
	}

	if got := ids(s.Calendar().Memories); !slices.Equal(got, memoryIDs) {
		t.Errorf("calendar on collage background: got %v, want %v", got, memoryIDs)
	}
}

func TestDeleteMemory(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)
	memoryIDs := addMemories(t, s, 2)

	after, err := s.DeleteMemory(memoryIDs[0])
	if err != nil || !slices.Equal(ids(after), memoryIDs[1:]) {
		t.Fatalf("DeleteMemory: %v, %v", after, err)
	}

	for _, id := range []string{memoryIDs[0], "../data", ""} {
		if _, err := s.Memory(id, Whole); !errors.Is(err, ErrNotFound) {
			t.Errorf("Memory(%q): got %v, want ErrNotFound", id, err)
		}
	}
}

func TestUpdateMemory(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name  string
		crop  store.Crop
		title string
		when  string
		code  string // empty: valid
	}{
		{name: "moved and zoomed", crop: store.Crop{X: -12.5, Y: 30, Zoom: 2.4, Rotation: 90}},
		{name: "zoom below 1", crop: store.Crop{Zoom: 0.5}, code: apierr.CropInvalid},
		{name: "zoom too far", crop: store.Crop{Zoom: 9}, code: apierr.CropInvalid},
		{name: "quarter turns only", crop: store.Crop{Zoom: 1, Rotation: 45}, code: apierr.CropInvalid},
		{name: "full turn", crop: store.Crop{Zoom: 1, Rotation: 360}, code: apierr.CropInvalid},
		{name: "too far aside", crop: store.Crop{X: 5000, Zoom: 1}, code: apierr.CropInvalid},
		{name: "titled and dated", crop: store.Centered, title: "Cassis", when: "été 2019"},
		{name: "title too long", crop: store.Centered, title: strings.Repeat("é", 31), code: apierr.FieldTooLong},
		{name: "date too long", crop: store.Centered, when: strings.Repeat("a", 21), code: apierr.FieldTooLong},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t, nil)
			id := addMemories(t, s, 1)[0]

			after, err := s.UpdateMemory(id, MemoryInput{Crop: tt.crop, Title: "  " + tt.title + " ", When: tt.when})
			if tt.code != "" {
				if !hasCode(err, tt.code) {
					t.Fatalf("got %v, want %s", err, tt.code)
				}

				return
			}

			if err != nil || after[0].Crop != tt.crop || after[0].Title != tt.title || after[0].When != tt.when {
				t.Fatalf("got %+v, %v", after, err)
			}
		})
	}
}

func TestUpdateMemory_NewAndUnknown(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)
	addMemories(t, s, 1)

	if got := s.Memories()[0].Crop; got != store.Centered {
		t.Errorf("new memory: got %+v, want centred", got)
	}

	if _, err := s.UpdateMemory("nope", MemoryInput{Crop: store.Centered}); !errors.Is(err, ErrNotFound) {
		t.Errorf("unknown memory: got %v, want ErrNotFound", err)
	}
}

func TestClearMemories(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)
	memoryIDs := addMemories(t, s, 3)

	if err := s.ClearMemories(); err != nil {
		t.Fatal(err)
	}

	if got := s.Memories(); len(got) != 0 {
		t.Errorf("after clear: got %d memories, want 0", len(got))
	}

	if _, err := s.Memory(memoryIDs[0], Whole); !errors.Is(err, ErrNotFound) {
		t.Errorf("cleared memory: got %v, want ErrNotFound", err)
	}

	if _, err := s.AddMemory(Upload{Photo: tinyJPEG(t)}, MemoryMeta{}); err != nil {
		t.Errorf("add after clear: %v", err)
	}
}

func TestSetPhotoCrop(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)

	if _, err := s.SetPhotoCrop(1, store.Centered); !errors.Is(err, ErrNotFound) {
		t.Errorf("crop without a photo: got %v, want ErrNotFound", err)
	}

	if _, err := s.SetPhoto(1, Upload{Photo: tinyJPEG(t)}); err != nil {
		t.Fatal(err)
	}

	if _, err := s.SetPhotoCrop(1, store.Crop{Zoom: 9}); err == nil {
		t.Error("zoom 9: want an input error")
	}

	framed := store.Crop{X: 10, Y: -5, Zoom: 2, Rotation: 90}

	c, err := s.SetPhotoCrop(1, framed)
	if err != nil || c.PhotoCrop != framed {
		t.Fatalf("SetPhotoCrop = %+v, %v", c.PhotoCrop, err)
	}

	// A new photo starts centred again.
	if c, err := s.SetPhoto(1, Upload{Photo: tinyJPEG(t)}); err != nil || c.PhotoCrop != store.Centered {
		t.Errorf("after a new photo: crop %+v, %v", c.PhotoCrop, err)
	}
}

func TestResetCase(t *testing.T) {
	t.Parallel()

	opened := testNow
	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, true)
		d.Case(1).OpenedAt, d.Case(1).NotifiedAt, d.Case(1).Time = &opened, &opened, "18:00"
	})

	withPhoto, err := s.SetPhoto(1, Upload{Photo: tinyJPEG(t)})
	if err != nil {
		t.Fatal(err)
	}

	replied, err := s.AddReplyPhoto(1, Upload{Photo: tinyJPEG(t)}, MemoryMeta{})
	if err != nil {
		t.Fatal(err)
	}

	c, err := s.ResetCase(1)
	if err != nil {
		t.Fatal(err)
	}

	if !reflect.DeepEqual(c.Case, store.Case{N: 1}) {
		t.Errorf("after reset: %+v, want an empty case 1", c.Case)
	}

	if _, err := s.photos.Stat(withPhoto.Photo); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("photo of a reset case still on disk (%v)", err)
	}

	// The collage shows it still: it stays.
	if _, err := s.photos.Stat(replied.Content.Reply.Photos[0].File); err != nil {
		t.Errorf("reply photo of a reset case, still in the collage, gone from disk (%v)", err)
	}

	if _, err := s.ResetCase(41); !errors.Is(err, ErrNotFound) {
		t.Errorf("ResetCase(41) = %v, want ErrNotFound", err)
	}
}

func TestSwapGifts(t *testing.T) {
	t.Parallel()

	const hour = "20:30"

	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, false)
		write(d, 2, laterDate, "", false)
		d.Case(1).Time = hour
	})

	withPhoto, err := s.SetPhoto(1, Upload{Photo: tinyJPEG(t)})
	if err != nil {
		t.Fatal(err)
	}

	after, err := s.SwapGifts(1, 2)
	if err != nil {
		t.Fatal(err)
	}

	// What each case is, then what it holds.
	type row struct{ date, hour, title, photo string }

	for i, want := range []row{
		{date: dueDate, hour: hour},
		{date: laterDate, title: giftTitle, photo: withPhoto.Photo},
	} {
		c := after[i]
		if got := (row{c.Date, c.Time, c.Title, c.Photo}); c.N != i+1 || got != want {
			t.Errorf("case %d: %+v, want case %d: %+v", c.N, got, i+1, want)
		}
	}

	// The photo is served from its new case.
	f, err := s.Photo(2)
	if err != nil {
		t.Fatal(err)
	}

	if err := f.Close(); err != nil {
		t.Error(err)
	}
}

func TestInsertCase(t *testing.T) {
	t.Parallel()

	const hour = "20:30"

	notified := testNow
	s := newService(t, func(d *store.Data) {
		write(d, 1, "2027-01-12", "One", true)
		write(d, 2, "2027-01-16", "Two", true)
		write(d, 3, "2027-01-20", "Three", false)
		d.Case(4).Date = "2027-02-01"
		write(d, 5, "2027-02-10", "Five", false)
		d.Case(2).NotifiedAt = &notified
		d.Case(3).Time = hour
	})

	after, err := s.InsertCase(2)
	if err != nil {
		t.Fatal(err)
	}

	// The cases from 2 move one case on, whole, up to the empty case 4,
	// whose date goes; case 2 is left empty, with no date. Case 5 stays.
	type row struct {
		date, hour, title string
		active, notified  bool
	}

	for i, want := range []row{
		{date: "2027-01-12", title: "One", active: true},
		{},
		{date: "2027-01-16", title: "Two", active: true, notified: true},
		{date: "2027-01-20", hour: hour, title: "Three"},
		{date: "2027-02-10", title: "Five"},
	} {
		c := after[i]

		got := row{c.Date, c.Time, c.Title, c.Active, c.NotifiedAt != nil}
		if c.N != i+1 || got != want {
			t.Errorf("case %d: %+v, want case %d: %+v", c.N, got, i+1, want)
		}
	}
}

func TestInsertCase_Refused(t *testing.T) {
	t.Parallel()

	opened := testNow

	tests := []struct {
		name     string
		setup    func(d *store.Data)
		n        int
		wantCode string // empty: not found
		wantN    int
	}{
		{
			name:     "before an opened case",
			setup:    func(d *store.Data) { d.Case(3).OpenedAt = &opened },
			n:        2,
			wantCode: apierr.InsertOpened,
			wantN:    3,
		},
		{
			name: "no empty case after",
			setup: func(d *store.Data) {
				for n := 4; n <= 40; n++ {
					write(d, n, laterDate, "Full", false)
				}
			},
			n:        2,
			wantCode: apierr.InsertNoRoom,
			wantN:    2,
		},
		{name: "at no case", setup: func(*store.Data) {}, n: 41},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t, func(d *store.Data) {
				write(d, 2, laterDate, "Two", false)
				write(d, 3, laterDate, "Three", true)
				tt.setup(d)
			})

			_, err := s.InsertCase(tt.n)
			state, _ := errors.AsType[*StateError](err)

			switch {
			case tt.wantCode == "" && errors.Is(err, ErrNotFound):
			case state != nil && state.Code == tt.wantCode && state.Params["n"] == tt.wantN:
			default:
				t.Errorf("InsertCase(%d) = %v, want %q for case %d", tt.n, err, tt.wantCode, tt.wantN)
			}

			if c, err := s.Case(2); err != nil || c.Title != "Two" {
				t.Errorf("case 2 changed: %+v, %v", c, err)
			}
		})
	}
}

func TestRemoveCase(t *testing.T) {
	t.Parallel()

	const hour = "20:30"

	notified := testNow
	s := newService(t, func(d *store.Data) {
		write(d, 1, "2027-01-12", "One", true)
		d.Case(2).Date = "2027-01-14"
		write(d, 3, "2027-01-16", "Three", true)
		write(d, 4, "2027-01-20", "Four", false)
		write(d, 6, "2027-02-10", "Six", false)
		d.Case(3).NotifiedAt = &notified
		d.Case(4).Time = hour
	})

	after, err := s.RemoveCase(2)
	if err != nil {
		t.Fatal(err)
	}

	// Cases 3 and 4 move one case back, whole, over the empty case 2, whose
	// date goes; case 4 is left empty, with no date. Cases 5 and 6 stay.
	type row struct {
		date, hour, title string
		active, notified  bool
	}

	for i, want := range []row{
		{date: "2027-01-12", title: "One", active: true},
		{date: "2027-01-16", title: "Three", active: true, notified: true},
		{date: "2027-01-20", hour: hour, title: "Four"},
		{},
		{},
		{date: "2027-02-10", title: "Six"},
	} {
		c := after[i]

		got := row{c.Date, c.Time, c.Title, c.Active, c.NotifiedAt != nil}
		if c.N != i+1 || got != want {
			t.Errorf("case %d: %+v, want case %d: %+v", c.N, got, i+1, want)
		}
	}
}

func TestRemoveCase_UpToTheLast(t *testing.T) {
	t.Parallel()

	s := newService(t, func(d *store.Data) {
		for n := 3; n <= 40; n++ {
			write(d, n, laterDate, fmt.Sprint("Gift ", n), false)
		}
	})

	after, err := s.RemoveCase(2)
	if err != nil {
		t.Fatal(err)
	}

	if after[1].Title != "Gift 3" || after[38].Title != "Gift 40" || !isEmpty(after[39].Case) {
		t.Errorf("cases 2, 39, 40: %q, %q, %q", after[1].Title, after[38].Title, after[39].Title)
	}
}

func TestRemoveCase_Refused(t *testing.T) {
	t.Parallel()

	opened := testNow

	tests := []struct {
		name     string
		setup    func(d *store.Data)
		n        int
		wantCode string // empty: not found
		wantN    int
	}{
		{name: "a case with a gift", setup: func(*store.Data) {}, n: 3, wantCode: apierr.RemoveNotEmpty, wantN: 3},
		{
			name:     "before an opened case",
			setup:    func(d *store.Data) { d.Case(4).OpenedAt = &opened },
			n:        2,
			wantCode: apierr.RemoveOpened,
			wantN:    4,
		},
		{name: "with no gift right after", setup: func(*store.Data) {}, n: 5, wantCode: apierr.RemoveNothingAfter, wantN: 5},
		{name: "the last case", setup: func(*store.Data) {}, n: 40, wantCode: apierr.RemoveNothingAfter, wantN: 40},
		{name: "at no case", setup: func(*store.Data) {}, n: 41},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t, func(d *store.Data) {
				write(d, 3, laterDate, "Three", false)
				write(d, 4, laterDate, "Four", true)
				tt.setup(d)
			})

			_, err := s.RemoveCase(tt.n)
			state, _ := errors.AsType[*StateError](err)

			switch {
			case tt.wantCode == "" && errors.Is(err, ErrNotFound):
			case state != nil && state.Code == tt.wantCode && state.Params["n"] == tt.wantN:
			default:
				t.Errorf("RemoveCase(%d) = %v, want %q for case %d", tt.n, err, tt.wantCode, tt.wantN)
			}

			if c, err := s.Case(3); err != nil || c.Title != "Three" {
				t.Errorf("case 3 changed: %+v, %v", c, err)
			}
		})
	}
}

func TestSwapGifts_Refused(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name     string
		n, with  int
		wantCode string // empty: not found
	}{
		{name: "from an activated case", n: 1, with: 2, wantCode: apierr.CaseNotMovable},
		{name: "to an activated case", n: 2, with: 1, wantCode: apierr.CaseNotMovable},
		{name: "with itself", n: 2, with: 2, wantCode: apierr.CaseSame},
		{name: "to no case", n: 2, with: 41},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			s := newService(t, func(d *store.Data) {
				write(d, 1, laterDate, giftTitle, true)
				write(d, 2, laterDate, "Plus tard", false)
			})

			_, err := s.SwapGifts(tt.n, tt.with)
			state, _ := errors.AsType[*StateError](err)
			input, _ := errors.AsType[*InputError](err)

			switch {
			case tt.wantCode == "" && errors.Is(err, ErrNotFound):
			case state != nil && state.Code == tt.wantCode && state.Params["n"] == 1:
			case input != nil && input.Code == tt.wantCode:
			default:
				t.Errorf("SwapGifts(%d, %d) = %v, want %q", tt.n, tt.with, err, tt.wantCode)
			}

			if c, err := s.Case(2); err != nil || c.Title != "Plus tard" {
				t.Errorf("case 2 changed: %+v, %v", c, err)
			}
		})
	}
}
