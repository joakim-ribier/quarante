package handler

import (
	"strconv"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// The JSON the API answers with. store.Settings is sent as it is: it holds
// nothing secret.

// gridCase is a case in the visitor's grid. Title and Photo come only with
// an open case.
type gridCase struct {
	N     int            `json:"n"`
	Date  string         `json:"date"`
	State calendar.State `json:"state"`
	// OpensAt is when an activated locked case opens: its countdown.
	OpensAt *time.Time `json:"opensAt,omitempty"`
	Title   string     `json:"title,omitempty"`
	Photo   string     `json:"photo,omitempty"`
	// PhotoCrop comes with Photo.
	PhotoCrop *store.Crop `json:"photoCrop,omitempty"`
}

type calendarPage struct {
	Settings    store.Settings `json:"settings"`
	OpenedCount int            `json:"openedCount"`
	Next        string         `json:"next,omitempty"`
	// NextAt is when the case of Next opens, if it is activated.
	NextAt *time.Time `json:"nextAt,omitempty"`
	Cases  []gridCase `json:"cases"`
	// Memories are the collage's photos; empty on the paper background.
	Memories []framedPhoto `json:"memories"`
	// Souvenirs are the pictures she made of her open cases, by number.
	Souvenirs []keptSouvenir `json:"souvenirs"`
}

// keptSouvenir is the souvenir of case N, in her calendar's pile of them.
type keptSouvenir struct {
	N   int    `json:"n"`
	URL string `json:"url"`
	// Thumb is its thumbnail, for the pile.
	Thumb string    `json:"thumb"`
	At    time.Time `json:"at"`
}

// framedPhoto is a photo of the collage, for the visitor.
type framedPhoto struct {
	// ID names it in a souvenir's recipe.
	ID  string `json:"id"`
	URL string `json:"url"`
	// Thumb is its thumbnail, for the collage and the pile.
	Thumb string     `json:"thumb"`
	Crop  store.Crop `json:"crop"`
	Title string     `json:"title"`
	When  string     `json:"when"`
	// TakenAt is the day it was taken (YYYY-MM-DD), "" unknown: her
	// souvenir lays those of the gift's day first, the admin sorts by it.
	TakenAt string `json:"takenAt"`
}

// memoryInput is the body that sets a photo of the collage.
type memoryInput struct {
	Crop  store.Crop `json:"crop"`
	Title string     `json:"title"`
	When  string     `json:"when"`
}

// memory is a photo of the collage, for the admin.
type memory struct {
	framedPhoto
	Place string `json:"place"`
	// Source lets the admin's page skip a photo already sent.
	Source string `json:"source"`
	// HasThumb: its thumbnail is made; else something is wrong on the server.
	HasThumb bool `json:"hasThumb"`
}

// caseDetail is a ready or open case, whole.
type caseDetail struct {
	N       int            `json:"n"`
	Date    string         `json:"date"`
	State   calendar.State `json:"state"`
	Title   string         `json:"title"`
	Message string         `json:"message"`
	Kind    string         `json:"kind"`
	// GiftDay is the day the gift takes place; empty: the case's date.
	GiftDay string `json:"giftDay,omitempty"`
	Photo   string `json:"photo,omitempty"`
	// PhotoCrop frames Photo in the polaroid; it comes with Photo.
	PhotoCrop *store.Crop `json:"photoCrop,omitempty"`
	OpenedAt  *time.Time  `json:"openedAt,omitempty"`
	// Reply is what the visitor sent back; none until she does.
	Reply *reply `json:"reply,omitempty"`
}

// reply is what the visitor sent back about an open case.
type reply struct {
	Heart bool   `json:"heart"`
	Word  string `json:"word"`
	// Photos are her photos of the moment, in the order sent.
	Photos   []replyPhoto `json:"photos"`
	Souvenir *souvenir    `json:"souvenir,omitempty"`
	// Draft is her souvenir not made yet, as she left it.
	Draft *gift.PageDraft `json:"draft,omitempty"`
	At    time.Time       `json:"at"`
}

// souvenir is the picture she made of the case, and when.
type souvenir struct {
	URL string    `json:"url"`
	At  time.Time `json:"at"`
}

// replyPhoto is one of her photos of the moment: its id to frame or
// remove it.
type replyPhoto struct {
	ID   string     `json:"id"`
	URL  string     `json:"url"`
	Crop store.Crop `json:"crop"`
}

// replyInput is the body that sets the heart and the word.
type replyInput struct {
	Heart bool            `json:"heart"`
	Word  string          `json:"word"`
	Draft *gift.PageDraft `json:"draft"`
}

// adminCase is a case as the admin sees it.
type adminCase struct {
	caseDetail
	// Time is the case's own hour; empty: the settings'.
	Time string `json:"time"`
	// OpensAt is when the case opens, at whichever hour.
	OpensAt     *time.Time      `json:"opensAt,omitempty"`
	Active      bool            `json:"active"`
	ActivatedAt *time.Time      `json:"activatedAt,omitempty"`
	NotifiedAt  *time.Time      `json:"notifiedAt,omitempty"`
	Status      calendar.Status `json:"status"`
}

type caseInput struct {
	Date    string `json:"date"`
	Time    string `json:"time"`
	GiftDay string `json:"giftDay"`
	Title   string `json:"title"`
	Message string `json:"message"`
	Kind    string `json:"kind"`
}

// Photo URL prefixes: the visitor's checks the case's state, the admin's
// does not.
const (
	visitorPrefix = "/api"
	adminPrefix   = "/api/admin"
)

// photoURL is the address of a photo; the id in it changes with each new
// photo, so browsers may keep it.
func photoURL(prefix string, n int, id string) string {
	if id == "" {
		return ""
	}

	return prefix + "/photos/" + strconv.Itoa(n) + "?v=" + id
}

// toReply is a reply for JSON: nil before she sent any. A photo of the
// moment's file never changes: its id is enough to cache it.
func toReply(prefix string, n int, r store.Reply, photoIDs []string, draft *gift.PageDraft) *reply {
	if r.At.IsZero() {
		return nil
	}

	photos := make([]replyPhoto, 0, len(photoIDs))
	for i, id := range photoIDs {
		url := prefix + "/reply-photos/" + strconv.Itoa(n) + "/" + id
		photos = append(photos, replyPhoto{ID: id, URL: url, Crop: r.Photos[i].Crop})
	}

	out := &reply{Heart: r.Heart, Word: r.Word, Photos: photos, Draft: draft, At: r.At}
	if r.Souvenir != nil {
		out.Souvenir = &souvenir{URL: souvenirURL(prefix, n, r.Souvenir.At, gift.Whole), At: r.Souvenir.At}
	}

	return out
}

// souvenirURL is the address of case n's souvenir. A case reset may get
// another: its time tells them apart.
func souvenirURL(prefix string, n int, at time.Time, size gift.Size) string {
	return prefix + "/souvenirs/" + strconv.Itoa(n) + sizePath(size) + "?v=" + strconv.FormatInt(at.Unix(), 10)
}

// memoryURL is the address of a photo of the collage. A memory's file
// never changes, so its id is enough to cache it.
func memoryURL(prefix, id string, size gift.Size) string {
	return prefix + "/memories/" + id + sizePath(size)
}

// sizePath ends the address of a photo at size: its thumbnail's is the
// photo's, then /thumb.
func sizePath(size gift.Size) string {
	if size == gift.Thumb {
		return "/thumb"
	}

	return ""
}

// framed is a photo of the collage, its links under prefix.
func framed(prefix string, m gift.MemoryView) framedPhoto {
	return framedPhoto{
		ID:      m.ID,
		URL:     memoryURL(prefix, m.ID, gift.Whole),
		Thumb:   memoryURL(prefix, m.ID, gift.Thumb),
		Crop:    m.Crop,
		Title:   m.Title,
		When:    m.When,
		TakenAt: m.TakenAt,
	}
}

func toMemories(memories []gift.MemoryView) []memory {
	out := make([]memory, 0, len(memories))
	for _, m := range memories {
		out = append(out, memory{
			framedPhoto: framed(adminPrefix, m),
			Place:       m.Place,
			Source:      m.Source,
			HasThumb:    m.HasThumb,
		})
	}

	return out
}

// toCalendarPage gives her calendar, its photos' links under prefix: hers,
// or the admin's for the preview.
func toCalendarPage(cal gift.Calendar, prefix string) calendarPage {
	page := calendarPage{
		Settings:    cal.Settings,
		OpenedCount: cal.OpenedCount,
		Next:        cal.Next,
		NextAt:      instant(cal.NextAt),
		Cases:       make([]gridCase, 0, len(cal.Cases)),
		Memories:    make([]framedPhoto, 0, len(cal.Memories)),
		Souvenirs:   []keptSouvenir{},
	}
	for _, m := range cal.Memories {
		page.Memories = append(page.Memories, framed(prefix, m))
	}

	for _, c := range cal.Cases {
		g := gridCase{N: c.N, Date: c.Date, State: c.State, OpensAt: instant(c.OpensAt)}
		if c.Content != nil {
			g.Title = c.Content.Title
			g.Photo = photoURL(prefix, c.N, c.Content.PhotoID)
			g.PhotoCrop = cropOf(g.Photo, c.Content.Crop)

			if kept := c.Content.Reply.Souvenir; kept != nil {
				page.Souvenirs = append(page.Souvenirs, keptSouvenir{
					N:     c.N,
					URL:   souvenirURL(prefix, c.N, kept.At, gift.Whole),
					Thumb: souvenirURL(prefix, c.N, kept.At, gift.Thumb),
					At:    kept.At,
				})
			}
		}

		page.Cases = append(page.Cases, g)
	}

	return page
}

func toCaseDetail(c gift.VisitorCase) caseDetail {
	d := caseDetail{N: c.N, Date: c.Date, State: c.State}
	if c.Content != nil {
		d.Title, d.Message, d.Kind = c.Content.Title, c.Content.Message, c.Content.Kind
		d.GiftDay = c.Content.GiftDay
		d.Photo = photoURL(visitorPrefix, c.N, c.Content.PhotoID)
		d.PhotoCrop = cropOf(d.Photo, c.Content.Crop)
		d.OpenedAt = c.Content.OpenedAt
		d.Reply = toReply(visitorPrefix, c.N, c.Content.Reply, c.Content.ReplyPhotoIDs, c.Content.Draft)
	}

	return d
}

func toAdminCase(c gift.AdminCase) adminCase {
	return adminCase{
		N:           c.N,
		Date:        c.Date,
		State:       c.State,
		Title:       c.Title,
		Message:     c.Message,
		Kind:        c.Kind,
		GiftDay:     c.GiftDay,
		Photo:       photoURL(adminPrefix, c.N, c.PhotoID),
		PhotoCrop:   cropOf(c.PhotoID, c.PhotoCrop),
		OpenedAt:    c.OpenedAt,
		Reply:       toReply(adminPrefix, c.N, c.Reply, c.ReplyPhotoIDs, nil),
		Time:        c.Time,
		OpensAt:     instant(c.OpensAt),
		Active:      c.Active,
		ActivatedAt: c.ActivatedAt,
		NotifiedAt:  c.NotifiedAt,
		Status:      c.Status,
	}
}

// cropOf is a photo's crop for JSON: none without a photo; centred for a
// photo sent before crops (cut to the frame already).
func cropOf(photo string, crop store.Crop) *store.Crop {
	if photo == "" {
		return nil
	}

	if crop.Zoom == 0 {
		crop = store.Centered
	}

	return &crop
}

// instant is t for JSON: nil (left out) for the zero time.
func instant(t time.Time) *time.Time {
	if t.IsZero() {
		return nil
	}

	return &t
}

// swapInput is the case to exchange the gift with.
type swapInput struct {
	With int `json:"with"`
}

// status is what this installation has.
type status struct {
	// Towns is how many towns the server knows, to name where photos were
	// taken; 0 without their list.
	Towns int `json:"towns"`
}
