package reminder

import (
	"cmp"
	"context"
	"errors"
	"log/slog"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/mail"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

const leaAddress = "lea@example.org"

type fakeGifts struct {
	due      []int
	reminded []int
	to, from string
	lang     string // empty: French
}

func (g *fakeGifts) DueReminders() []int   { return slices.DeleteFunc(slices.Clone(g.due), g.isReminded) }
func (g *fakeGifts) isReminded(n int) bool { return slices.Contains(g.reminded, n) }
func (g *fakeGifts) MarkReminded(n int) error {
	g.reminded = append(g.reminded, n)
	return nil
}
func (g *fakeGifts) MailTo() string   { return g.to }
func (g *fakeGifts) MailFrom() string { return g.from }
func (g *fakeGifts) Settings() store.Settings {
	return store.Settings{Recipient: "Léa", Sender: "Max", Initials: "LM", Lang: cmp.Or(g.lang, store.LangFrench)}
}
func (*fakeGifts) VisitorToken() string { return "tok" }

type fakeMail struct {
	sent []mail.Message
	err  error
}

func (m *fakeMail) Send(_ context.Context, msg mail.Message) error {
	if m.err != nil {
		return m.err
	}

	m.sent = append(m.sent, msg)

	return nil
}

func newReminder(g *fakeGifts, m *fakeMail, now *time.Time) *Reminder {
	return New(Config{
		Gifts:     g,
		Mail:      m,
		PublicURL: "https://quarante.example.org/",
		Log:       slog.New(slog.DiscardHandler),
		Now:       func() time.Time { return *now },
	})
}

func TestSendDue(t *testing.T) {
	t.Parallel()

	now := time.Date(2027, 1, 16, 9, 0, 0, 0, time.UTC)
	g, m := &fakeGifts{due: []int{3, 40}, to: leaAddress}, &fakeMail{}
	r := newReminder(g, m, &now)

	r.sendDue(t.Context())
	r.sendDue(t.Context()) // nothing more: both recorded

	if len(m.sent) != 2 || !slices.Equal(g.reminded, []int{3, 40}) {
		t.Fatalf("sent %d, reminded %v: want 2 mails, cases 3 and 40", len(m.sent), g.reminded)
	}

	first, last := m.sent[0], m.sent[1]
	if first.To != leaAddress || first.Subject != "La case 3 t'attend" || last.Subject != "La dernière case t'attend" {
		t.Errorf("to %q, subjects %q %q", first.To, first.Subject, last.Subject)
	}

	link := "https://quarante.example.org/case/3?k=tok"
	for _, body := range []string{first.Text, first.HTML} {
		if !strings.Contains(body, link) || !strings.Contains(body, "Léa") || !strings.Contains(body, "garde-le pour toi") {
			t.Errorf("body without the case's link, its warning or the name:\n%s", body)
		}
	}
}

func TestSendDue_RetriesLater(t *testing.T) {
	t.Parallel()

	now := time.Date(2027, 1, 16, 9, 0, 0, 0, time.UTC)
	g, m := &fakeGifts{due: []int{3}, to: leaAddress}, &fakeMail{err: errors.New("down")}
	r := newReminder(g, m, &now)

	r.sendDue(t.Context())

	m.err = nil
	now = now.Add(retryAfter - time.Second)

	r.sendDue(t.Context())

	if len(m.sent) != 0 {
		t.Fatal("tried again before retryAfter")
	}

	now = now.Add(time.Second)

	r.sendDue(t.Context())

	if len(m.sent) != 1 || !slices.Equal(g.reminded, []int{3}) {
		t.Fatalf("sent %d, reminded %v: want the mail sent after retryAfter", len(m.sent), g.reminded)
	}
}

func TestSendTest(t *testing.T) {
	t.Parallel()

	now := time.Now()
	g, m := &fakeGifts{}, &fakeMail{}
	r := newReminder(g, m, &now)

	g.to = leaAddress

	if err := r.SendTest(t.Context(), "me@example.org"); err != nil {
		t.Fatal(err)
	}

	if err := r.SendTestSouvenir(t.Context(), "me@example.org", 2, []byte("jpeg")); err != nil {
		t.Fatal(err)
	}

	for _, sent := range m.sent {
		if sent.To != "me@example.org" || !strings.HasPrefix(sent.Subject, "[Essai] ") {
			t.Errorf("sent %q to %q: want a test to the address given", sent.Subject, sent.To)
		}
	}

	if len(m.sent) != 2 || len(g.reminded) != 0 {
		t.Errorf("sent %+v, reminded %v: want two test mails, nothing recorded", m.sent, g.reminded)
	}
}

func TestSendSouvenir(t *testing.T) {
	t.Parallel()

	now := time.Now()
	g, m := &fakeGifts{from: "Ton calendrier"}, &fakeMail{}
	r := newReminder(g, m, &now)
	picture := []byte("jpeg")

	if err := r.SendSouvenir(t.Context(), 2, picture, now); err != nil || len(m.sent) != 0 {
		t.Fatalf("without an address: err %v, sent %d, want nothing sent", err, len(m.sent))
	}

	g.to = leaAddress

	if err := r.SendSouvenir(t.Context(), 2, picture, now); err != nil {
		t.Fatal(err)
	}

	if len(m.sent) != 1 {
		t.Fatalf("sent %d, want one mail", len(m.sent))
	}

	checkSouvenirMail(t, m.sent[0])
	checkSouvenirLink(t, m.sent[0])
}

// checkSouvenirMail checks the souvenir of case 2 mailed to her: subject,
// the picture shown and attached.
func checkSouvenirMail(t *testing.T, sent mail.Message) {
	t.Helper()

	if sent.To != leaAddress || sent.Subject != "Ton souvenir de la case 2" || !strings.Contains(sent.Text, "© quarante.example.org") {
		t.Errorf("mail = %q to %q, text %q", sent.Subject, sent.To, sent.Text)
	}

	if len(sent.Files) != 1 || sent.Files[0].Name != "40-quarante-case-2.jpg" || string(sent.Files[0].Data) != "jpeg" {
		t.Errorf("files = %+v, want the picture attached", sent.Files)
	}

	if sent.FromName != "Ton calendrier" {
		t.Errorf("from %q, want the sender's name set", sent.FromName)
	}

	if len(sent.Inline) != 1 || sent.Inline[0].ID != "souvenir" || !strings.Contains(sent.HTML, `src="cid:souvenir"`) {
		t.Errorf("inline = %+v, want the picture shown in the mail", sent.Inline)
	}
}

// checkSouvenirLink checks the souvenir's link: her case, without the token
// that would open the calendar to whoever she forwards the mail to.
func checkSouvenirLink(t *testing.T, sent mail.Message) {
	t.Helper()

	for _, body := range []string{sent.Text, sent.HTML} {
		if !strings.Contains(body, "https://quarante.example.org/case/2") || strings.Contains(body, "k=") || strings.Contains(body, "garde-le pour toi") {
			t.Errorf("want the case's link, without the token nor its warning:\n%s", body)
		}
	}
}

func TestMailWords(t *testing.T) {
	t.Parallel()

	tests := []struct {
		lang, test, souvenir, day, sender string
		made                              time.Time
	}{
		{
			lang: store.LangFrench, test: "[Essai] La case 1 t'attend", souvenir: "Ton souvenir de la case 2",
			day: "1er décembre 2026", sender: "Ton calendrier des 40 ans", made: time.Date(2026, 12, 1, 9, 0, 0, 0, calendar.Location),
		},
		{
			lang: store.LangEnglish, test: "[Test] Box 1 is waiting for you", souvenir: "Your keepsake of box 2",
			day: "9 December 2026", sender: "Your 40th birthday calendar", made: time.Date(2026, 12, 9, 9, 0, 0, 0, calendar.Location),
		},
	}

	for _, tt := range tests {
		t.Run(tt.lang, func(t *testing.T) {
			t.Parallel()

			g, m := &fakeGifts{to: leaAddress, lang: tt.lang}, &fakeMail{}
			r := newReminder(g, m, &tt.made)

			if err := r.SendTest(t.Context(), "me@example.org"); err != nil {
				t.Fatal(err)
			}

			if err := r.SendSouvenir(t.Context(), 2, []byte("jpeg"), tt.made); err != nil {
				t.Fatal(err)
			}

			test, souvenir := m.sent[0], m.sent[1]
			if test.Subject != tt.test || souvenir.Subject != tt.souvenir {
				t.Errorf("subjects %q, %q: want %q, %q", test.Subject, souvenir.Subject, tt.test, tt.souvenir)
			}

			if !strings.Contains(souvenir.Text, tt.day) || !strings.Contains(souvenir.HTML, tt.day) || !strings.Contains(souvenir.HTML, `lang="`+tt.lang+`"`) {
				t.Errorf("souvenir without %q in %s:\n%s\n%s", tt.day, tt.lang, souvenir.Text, souvenir.HTML)
			}

			if test.FromName != tt.sender || Sender(g) != tt.sender {
				t.Errorf("from %q, Sender %q: want the default %q", test.FromName, Sender(g), tt.sender)
			}
		})
	}
}

func TestSender(t *testing.T) {
	t.Parallel()

	if got := Sender(&fakeGifts{from: "Le facteur", lang: store.LangEnglish}); got != "Le facteur" {
		t.Errorf("Sender = %q, want the name set", got)
	}
}
