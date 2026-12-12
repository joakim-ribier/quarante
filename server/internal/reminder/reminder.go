// Package reminder mails the visitor when a case can be opened: once per
// case, at the minute it opens (or as soon as it is activated, when its hour
// has passed). The mail says which case, nothing of the gift. It mails her
// too the souvenir she makes of a case: shown in the mail, and attached.
package reminder

import (
	"bytes"
	"cmp"
	"context"
	"embed"
	htmltemplate "html/template"
	"log/slog"
	"net/url"
	"strconv"
	"strings"
	texttemplate "text/template"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/mail"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// Gifts is what the reminders need of the cases.
type Gifts interface {
	DueReminders() []int
	MarkReminded(n int) error
	MailTo() string
	MailFrom() string
	Settings() store.Settings
	VisitorToken() string
}

// Config is what the reminders need.
type Config struct {
	Gifts Gifts
	Mail  mail.Sender
	// PublicURL is the site's address: the mail's button opens the case
	// there, a reminder's with the visitor's link.
	PublicURL string
	Log       *slog.Logger
	Now       func() time.Time
}

// How often the cases are looked at, and how long a failed mail waits
// before it is tried again.
const (
	every      = time.Minute
	retryAfter = 10 * time.Minute
)

//go:embed templates
var templates embed.FS

// languages are the mails' templates in each of store.Langs: the markup is
// the same in all (templates/*.html, *.txt), the words are the language's
// (templates/<lang>/words.tmpl).
var languages = parseLanguages()

// language is the mails' templates in one language.
type language struct {
	html *htmltemplate.Template
	text *texttemplate.Template
	// sender is the name her mails show unless another is set.
	sender string
}

func parseLanguages() map[string]language {
	out := map[string]language{}

	for _, lang := range store.Langs {
		words := "templates/" + lang + "/words.tmpl"
		l := language{
			html: htmltemplate.Must(htmltemplate.ParseFS(templates, "templates/*.html", words)),
			text: texttemplate.Must(texttemplate.ParseFS(templates, "templates/*.txt", words)),
		}

		var sender strings.Builder
		if err := l.text.ExecuteTemplate(&sender, "sender", nil); err != nil {
			panic(err)
		}

		l.sender = sender.String()
		out[lang] = l
	}

	return out
}

// languageOf is the templates in lang; French when lang is none of
// store.Langs.
func languageOf(lang string) language {
	if l, ok := languages[lang]; ok {
		return l
	}

	return languages[store.LangFrench]
}

// Sender is the name her mails show: the one set, else her language's.
func Sender(g Gifts) string {
	return cmp.Or(g.MailFrom(), languageOf(g.Settings().Lang).sender)
}

// Reminder sends the reminder mails.
type Reminder struct {
	cfg Config
	// failedAt is when a case's mail last failed; only Run's goroutine
	// reads and writes it.
	failedAt map[int]time.Time
}

// New returns the reminders over cfg.
func New(cfg Config) *Reminder {
	return &Reminder{cfg: cfg, failedAt: map[int]time.Time{}}
}

// Run sends the reminders due, now and every minute, until ctx ends.
func (r *Reminder) Run(ctx context.Context) {
	tick := time.NewTicker(every)
	defer tick.Stop()

	for {
		r.sendDue(ctx)

		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

// sendDue sends each reminder due, but those that failed a moment ago.
func (r *Reminder) sendDue(ctx context.Context) {
	now := r.cfg.Now()

	for _, n := range r.cfg.Gifts.DueReminders() {
		if at, failed := r.failedAt[n]; failed && now.Sub(at) < retryAfter {
			continue
		}

		if err := r.send(ctx, r.cfg.Gifts.MailTo(), n, false); err != nil {
			r.failedAt[n] = now
			r.cfg.Log.Warn("reminder not sent: tried again later", "case", n, "error", err)

			continue
		}

		delete(r.failedAt, n)

		if err := r.cfg.Gifts.MarkReminded(n); err != nil {
			r.cfg.Log.Error("reminder sent but not recorded: it may go twice", "case", n, "error", err)
			continue
		}

		r.cfg.Log.Info("reminder sent", "case", n)
	}
}

// SendTest sends the reminder of case 1, marked as a test, to to.
func (r *Reminder) SendTest(ctx context.Context, to string) error {
	return r.send(ctx, to, 1, true)
}

// SendTestSouvenir sends a souvenir of case n made now, marked as a test,
// to to.
func (r *Reminder) SendTestSouvenir(ctx context.Context, to string, n int, picture []byte) error {
	return r.souvenir(ctx, to, n, picture, r.cfg.Now(), true)
}

// SendReminder mails her the reminder of case n again, as it went.
func (r *Reminder) SendReminder(ctx context.Context, n int) error {
	return r.send(ctx, r.cfg.Gifts.MailTo(), n, false)
}

// SendSouvenir mails her the souvenir she made of case n at made, shown
// and attached; nothing without her address.
func (r *Reminder) SendSouvenir(ctx context.Context, n int, picture []byte, made time.Time) error {
	to := r.cfg.Gifts.MailTo()
	if to == "" {
		return nil
	}

	return r.souvenir(ctx, to, n, picture, made, false)
}

// souvenir mails to the souvenir of case n made at made, marked as a test
// or not. Its link carries no token: a souvenir is made to be shown, and
// forwarded it would give her whole calendar away.
func (r *Reminder) souvenir(ctx context.Context, to string, n int, picture []byte, made time.Time, test bool) error {
	p := r.pageOf(n)
	p.Made = made.In(calendar.Location)

	m, err := r.message(to, "souvenir", p, test)
	if err != nil {
		return err
	}

	// Shown as cid:souvenir (templates/souvenir.html), and to keep.
	file := mail.File{Name: "40-quarante-case-" + strconv.Itoa(n) + ".jpg", Type: "image/jpeg", Data: picture}
	m.Files = []mail.File{file}
	file.ID = "souvenir"
	m.Inline = []mail.File{file}

	return r.cfg.Mail.Send(ctx, m)
}

// page is what the templates write.
type page struct {
	// Lang is the language of the words (store.Langs).
	Lang string
	// Mark starts the subject of a test.
	Mark    string
	Subject string
	// Preview is the line inboxes show after the subject.
	Preview   string
	Recipient string
	Sender    string
	Initials  string
	N         int
	Total     int
	// Percent is how far the forty go with case N.
	Percent int
	IsLast  bool
	URL     string
	// HasKey tells whether URL carries the visitor's token: it then opens
	// the calendar to anyone.
	HasKey bool
	// Host is the site's name, for the copyright, as on its pages.
	Host string
	// Action is the button's word.
	Action string
	// Made is when the souvenir was made, where the calendar is.
	Made time.Time
}

// send mails to the reminder of case n, marked as a test or not.
func (r *Reminder) send(ctx context.Context, to string, n int, test bool) error {
	p := r.pageOf(n)
	p.URL += "?k=" + r.cfg.Gifts.VisitorToken()
	p.HasKey = true

	m, err := r.message(to, "case", p, test)
	if err != nil {
		return err
	}

	return r.cfg.Mail.Send(ctx, m)
}

// pageOf is what the mails of case n write.
func (r *Reminder) pageOf(n int) page {
	s := r.cfg.Gifts.Settings()
	base := strings.TrimSuffix(r.cfg.PublicURL, "/")

	var host string
	if u, err := url.Parse(base); err == nil {
		host = u.Hostname()
	}

	return page{
		Lang:      s.Lang,
		Recipient: s.Recipient,
		Sender:    s.Sender,
		Initials:  s.Initials,
		N:         n,
		Total:     calendar.Count,
		Percent:   n * 100 / calendar.Count,
		IsLast:    n == calendar.Count,
		URL:       base + "/case/" + strconv.Itoa(n),
		Host:      host,
	}
}

// message writes the mail of the templates named name (templates/), to to,
// marked as a test or not. Its subject, preview and button are the words
// name.subject, name.preview and name.action.
func (r *Reminder) message(to, name string, p page, test bool) (mail.Message, error) {
	l := languageOf(p.Lang)

	words := map[string]*string{name + ".subject": &p.Subject, name + ".preview": &p.Preview, name + ".action": &p.Action}
	if test {
		words["test"] = &p.Mark
	}

	for word, field := range words {
		var b strings.Builder
		if err := l.text.ExecuteTemplate(&b, word, p); err != nil {
			return mail.Message{}, err
		}

		*field = b.String()
	}

	var html, text bytes.Buffer
	if err := l.html.ExecuteTemplate(&html, name+".html", p); err != nil {
		return mail.Message{}, err
	}

	if err := l.text.ExecuteTemplate(&text, name+".txt", p); err != nil {
		return mail.Message{}, err
	}

	return mail.Message{To: to, FromName: Sender(r.cfg.Gifts), Subject: p.Mark + p.Subject, Text: text.String(), HTML: html.String()}, nil
}
