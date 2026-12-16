// Package store keeps all of Quarante's data in one JSON file, held in memory
// and written back whole on every change. Writes go to a temporary file that
// is then renamed over the old one, so a crash never leaves half a file.
package store

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"sync"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/calendar"
)

// Settings are the general settings the admin can edit.
type Settings struct {
	Recipient string `json:"recipient"`
	Sender    string `json:"sender"`
	Subtitle  string `json:"subtitle"`
	Signature string `json:"signature"`
	// Initials are pressed in the wax seal of a ready case.
	Initials string `json:"initials"`
	// Note is a hand-written word slipped between the header and the grid.
	Note string `json:"note"`
	// StartDate is the birthday, shown on top of the calendar.
	StartDate string `json:"startDate"`
	// OpenTime is the hour cases open on their day (calendar.ClockLayout),
	// unless a case sets its own.
	OpenTime string `json:"openTime"`
	Accent   string `json:"accent"`
	// Background is the calendar's background: BackgroundPaper or
	// BackgroundCollage.
	Background string `json:"background"`
	// Lang is the language of her calendar, her mails and her souvenirs:
	// one of Langs.
	Lang string `json:"lang"`
}

// The calendar's languages.
const (
	LangFrench  = "fr"
	LangEnglish = "en"
)

// Langs are the languages she may read the calendar in.
var Langs = []string{LangFrench, LangEnglish}

// The calendar's backgrounds.
const (
	// BackgroundPaper is the dotted notebook paper.
	BackgroundPaper = "paper"
	// BackgroundCollage scatters the memories as polaroids around the page.
	BackgroundCollage = "collage"
)

// Case is one of the 40 cases.
type Case struct {
	N int `json:"n"`
	// Date is the day the case can open (calendar.DateLayout); empty while
	// not decided yet ("bientôt").
	Date string `json:"date"`
	// Time is the hour the case opens on its day (calendar.ClockLayout);
	// empty: the settings' OpenTime.
	Time string `json:"time,omitempty"`
	// GiftDay is the day the gift takes place (calendar.DateLayout), when
	// the admin knows it (a dinner, a voucher); empty: the case's date.
	GiftDay string `json:"giftDay,omitempty"`
	Title   string `json:"title"`
	Message string `json:"message"`
	Kind    string `json:"kind"`
	Photo   string `json:"photo,omitempty"`
	// PhotoCrop frames the whole photo in the polaroid; the file is never
	// cut. Photos sent before it existed are cut to the frame already: zero,
	// they show centred.
	PhotoCrop   Crop       `json:"photoCrop"`
	Active      bool       `json:"active"`
	ActivatedAt *time.Time `json:"activatedAt,omitempty"`
	OpenedAt    *time.Time `json:"openedAt,omitempty"`
	// NotifiedAt is when the reminder mail saying the case can be opened
	// was sent; nil until then.
	NotifiedAt *time.Time `json:"notifiedAt,omitempty"`
	// Reply is what the visitor sent back once it was open.
	Reply Reply `json:"reply,omitzero"`
}

// Reply is what the visitor sends back about an open case: a heart, a
// word, photos of the moment. Each may be missing.
type Reply struct {
	Heart bool   `json:"heart,omitempty"`
	Word  string `json:"word,omitempty"`
	// Photos are her photos of the moment, in the order sent.
	Photos []ReplyPhoto `json:"photos,omitempty"`
	// Souvenir is the picture "Mon souvenir" made of the case, once for
	// all; nil until she makes it.
	Souvenir *Souvenir `json:"souvenir,omitempty"`
	// Draft is her souvenir as she left it, not made yet, to take it up
	// where she stopped; nil once made.
	Draft *Draft `json:"draft,omitempty"`
	// At is when she last changed it.
	At time.Time `json:"at,omitzero"`
}

// Draft is what she wrote on her souvenir not made yet, and the photos she
// laid by the gift.
type Draft struct {
	// Day is the day of the gift she gave; empty, the case's.
	Day         string `json:"day,omitempty"`
	GiftCaption string `json:"giftCaption,omitempty"`
	// Beside are the photos by the gift, a nil for an empty place.
	Beside []*DraftPhoto `json:"beside"`
}

// DraftPhoto is a photo of a draft: its file (photos/) and caption.
type DraftPhoto struct {
	File    string `json:"file"`
	Caption string `json:"caption,omitempty"`
}

// Souvenir is the picture of a case she made: its file (photos/), and when.
type Souvenir struct {
	File string    `json:"file"`
	At   time.Time `json:"at"`
	// Recipe is what she drew it from, to draw it again some day, bigger
	// or in another style; nil for those made before it was kept.
	Recipe *Recipe `json:"recipe,omitempty"`
}

// Recipe is all her souvenir was drawn from, the case's and the settings'
// as they were then: drawn again, it stays hers whatever the admin changes.
type Recipe struct {
	N       int    `json:"n"`
	Title   string `json:"title"`
	Message string `json:"message"`
	// Gift is the gift's photo, framed and captioned; File "" for the
	// drawing that stands in for a photo.
	Gift      RecipePhoto `json:"gift"`
	Sender    string      `json:"sender"`
	Recipient string      `json:"recipient"`
	// Birthday is the calendar's start (YYYY-MM-DD), on its footer.
	Birthday string `json:"birthday"`
	Lang     string `json:"lang"`
	Accent   string `json:"accent"`
	// Day is the day the gift took place (YYYY-MM-DD), the case's or hers.
	Day string `json:"day"`
	// Word is her word as written on it; empty, none was.
	Word string `json:"word,omitempty"`
	// Theme is the picture's: "notebook" by day, "dark" at night.
	Theme string `json:"theme"`
	// Beside are the photos by the gift, slot by slot; nil leaves one empty.
	Beside []*RecipePhoto `json:"beside"`
}

// RecipePhoto is a photo of a souvenir: its file (photos/), framed and
// captioned as it was.
type RecipePhoto struct {
	File    string `json:"file,omitempty"`
	Crop    Crop   `json:"crop"`
	Caption string `json:"caption,omitempty"`
}

// ReplyPhoto is one of her photos of the moment: the file, whole, and how
// she framed it in its polaroid.
type ReplyPhoto struct {
	File string `json:"file"`
	Crop Crop   `json:"crop"`
}

// Data is the whole file.
type Data struct {
	Version  int      `json:"version"`
	Settings Settings `json:"settings"`
	// Secret signs the visitor's cookie.
	Secret string `json:"secret"`
	// VisitorToken is the secret part of the visitor's link.
	VisitorToken string `json:"visitorToken"`
	Cases        []Case `json:"cases"`
	// Originals links a photo file (photos/) to its original as picked
	// (originals/); a photo sent before originals were kept has none.
	Originals map[string]string `json:"originals,omitempty"`
	// Memories are the photos of the collage background, in the order they
	// were added. They have nothing to do with the gifts.
	Memories []Memory `json:"memories"`
	// Mail is where the reminders go. Apart from Settings: the visitor's
	// page carries the settings, never an address.
	Mail Mail `json:"mail"`
	// Sessions are the admin's, open ones and some expired.
	Sessions []Session `json:"sessions,omitempty"`
}

// Session is a login of the admin: its token's hash alone, so that this file
// or its backups open nothing.
type Session struct {
	TokenHash string    `json:"tokenHash"`
	ExpiresAt time.Time `json:"expiresAt"`
}

// Mail is where the reminder mails go.
type Mail struct {
	// To is the visitor's address; empty: no reminder is sent.
	To string `json:"to"`
	// From is the sender's name her mails show; empty: the default one in
	// her language (reminder.Sender).
	From string `json:"from,omitempty"`
}

// Memory is a photo of the collage: the whole photo, and how it is framed
// in its polaroid. The pages frame it; the file is never cut.
type Memory struct {
	File string `json:"file"`
	Crop Crop   `json:"crop"`
	// Title and When are written on the polaroid; both may be empty. When
	// is free text ("été 2019"): a memory's day is seldom known.
	Title string `json:"title"`
	When  string `json:"when"`
	// TakenAt is the day the photo was taken (YYYY-MM-DD), read from its
	// metadata when sent; empty when it had none. Only the admin sees it.
	TakenAt string `json:"takenAt"`
	// Place is the town nearest to where it was taken, from its GPS
	// position (which is not kept); empty when unknown. Admin only.
	Place string `json:"place"`
	// Source is the SHA-256 of the file as picked (hex), before the browser
	// shrank it: the same photo sent twice has the same. Empty for photos
	// sent before it was kept.
	Source string `json:"source"`
}

// Crop frames a photo in a polaroid. At zoom 1 the photo, turned by
// Rotation, just covers the frame, centred; X and Y then move it, in
// percent of the frame's width and height.
type Crop struct {
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Zoom     float64 `json:"zoom"`
	Rotation int     `json:"rotation"`
}

// Centered is a photo covering its frame, centred, not turned.
var Centered = Crop{Zoom: 1}

// Store is the data file and its copy in memory.
type Store struct {
	mu   sync.Mutex
	path string
	data Data
}

// VisitorTokenBytes is the randomness of the visitor's link (its token).
const VisitorTokenBytes = 24

// DefaultStartDate is the birthday of a new file, until the admin sets hers:
// a day no one will take for it, shown as the other texts' places are
// (ui: lib/app, DEFAULT_START_DATE).
const DefaultStartDate = "1970-01-01"

// DefaultOpenTime is the hour cases open, until the admin sets another.
const DefaultOpenTime = "09:00"

// DefaultSettings are the settings of a new file, starting on startDate
// (YYYY-MM-DD). Names, initials and texts are the admin's to write: none by
// default, but the hand-written note.
func DefaultSettings(startDate string) Settings {
	return Settings{
		StartDate:  startDate,
		OpenTime:   DefaultOpenTime,
		Accent:     "#c4402f",
		Background: BackgroundPaper,
		Lang:       LangFrench,
	}
}

// Open loads the file at path, or creates it with default settings, 40 empty
// cases and fresh secrets.
func Open(path string) (*Store, error) {
	s := &Store{path: path}

	b, err := os.ReadFile(path) //nolint:gosec // G304: path is the admin's own configuration, not user input
	switch {
	case err == nil:
		if err := json.Unmarshal(b, &s.data); err != nil {
			return nil, fmt.Errorf("read %s: %w", path, err)
		}

		return s, nil
	case !errors.Is(err, os.ErrNotExist):
		return nil, err
	}

	d := Data{Version: currentVersion, Settings: DefaultSettings(DefaultStartDate), Memories: []Memory{}}
	if d.Secret, err = RandomToken(32); err != nil {
		return nil, err
	}

	if d.VisitorToken, err = RandomToken(VisitorTokenBytes); err != nil {
		return nil, err
	}

	for n := 1; n <= calendar.Count; n++ {
		d.Cases = append(d.Cases, Case{N: n})
	}

	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, err
	}

	if err := write(path, &d); err != nil {
		return nil, err
	}

	s.data = d

	return s, nil
}

// currentVersion is the version of the file's layout. A change of layout raises
// it, and Open then brings the older files up to it.
const currentVersion = 1

// Get returns a copy of the data, safe to read without the lock.
func (s *Store) Get() Data {
	s.mu.Lock()
	defer s.mu.Unlock()

	return clone(s.data)
}

// Update applies fn to a copy of the data and saves it. If fn or the write
// fails, nothing changes.
func (s *Store) Update(fn func(d *Data) error) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	d := clone(s.data)
	if err := fn(&d); err != nil {
		return err
	}

	if err := write(s.path, &d); err != nil {
		return err
	}

	s.data = d

	return nil
}

// Case returns the case numbered n, or nil.
func (d *Data) Case(n int) *Case {
	if n < 1 || n > len(d.Cases) {
		return nil
	}

	return &d.Cases[n-1]
}

func clone(d Data) Data {
	d.Cases = append([]Case(nil), d.Cases...)
	for i := range d.Cases {
		d.Cases[i].Reply.Photos = slices.Clone(d.Cases[i].Reply.Photos)
	}

	d.Memories = append([]Memory{}, d.Memories...)
	d.Originals = maps.Clone(d.Originals)
	d.Sessions = slices.Clone(d.Sessions)

	return d
}

// writeAndClose writes b to f, flushes it to disk and closes it.
func writeAndClose(f *os.File, b []byte) error {
	_, err := f.Write(b)
	if err == nil {
		err = f.Sync()
	}

	return errors.Join(err, f.Close())
}

func write(path string, d *Data) error {
	// The secrets belong in this file, which only the server reads (0600).
	b, err := json.MarshalIndent(d, "", "  ") //nolint:gosec // G117: see above
	if err != nil {
		return err
	}

	tmp, err := os.CreateTemp(filepath.Dir(path), ".data-*.json")
	if err != nil {
		return err
	}

	if err := writeAndClose(tmp, b); err != nil {
		return errors.Join(err, os.Remove(tmp.Name()))
	}

	return os.Rename(tmp.Name(), path)
}

// RandomToken returns n random bytes, URL-safe base64 encoded.
func RandomToken(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}

	return base64.RawURLEncoding.EncodeToString(b), nil
}
