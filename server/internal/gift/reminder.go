package gift

import (
	"net/mail"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// maxAddress is the longest mail address (RFC 5321).
const maxAddress = 254

// maxMailFrom is the longest sender's name, in characters.
const maxMailFrom = 60

// MailTo is the address the reminders go to; empty: none goes.
func (s *Service) MailTo() string {
	return s.store.Get().Mail.To
}

// SetMailTo sets the address the reminders go to; empty stops them.
func (s *Service) SetMailTo(to string) (string, error) {
	to = strings.TrimSpace(to)
	if to != "" && !validAddress(to) {
		return "", &InputError{Code: apierr.MailAddressInvalid}
	}

	err := s.store.Update(func(d *store.Data) error {
		d.Mail.To = to
		return nil
	})

	return to, err
}

// MailFrom is the sender's name set for her mails; empty: the default one
// in her language (reminder.Sender).
func (s *Service) MailFrom() string {
	return s.store.Get().Mail.From
}

// SetMailFrom sets the sender's name her mails show; empty puts the default
// one back. It returns the name set.
func (s *Service) SetMailFrom(from string) (string, error) {
	from = strings.TrimSpace(from)
	if utf8.RuneCountInString(from) > maxMailFrom || strings.ContainsFunc(from, unicode.IsControl) {
		return "", overMax(apierr.SenderNameInvalid, maxMailFrom)
	}

	err := s.store.Update(func(d *store.Data) error {
		d.Mail.From = from
		return nil
	})
	if err != nil {
		return "", err
	}

	return from, nil
}

// validAddress accepts a bare address ("name@example.org") whose domain has
// a dot: mail.ParseAddress alone takes "name@example".
func validAddress(to string) bool {
	if len(to) > maxAddress {
		return false
	}

	a, err := mail.ParseAddress(to)
	if err != nil || a.Address != to || a.Name != "" {
		return false
	}

	at := strings.LastIndexByte(to, '@')

	return strings.Contains(to[at+1:], ".")
}

// CheckReminder tells whether the reminder of case n can be mailed again: once
// the case can be opened (before, it would lead her to a closed case), and
// with her address set.
func (s *Service) CheckReminder(n int) error {
	c, err := s.Case(n)
	if err != nil {
		return err
	}

	if c.State == calendar.Locked {
		return &StateError{Code: apierr.CaseNotReady}
	}

	return s.checkMailTo()
}

// checkMailTo refuses a mail to her without her address.
func (s *Service) checkMailTo() error {
	if s.MailTo() == "" {
		return &StateError{Code: apierr.MailAddressMissing}
	}

	return nil
}

// DueReminders are the cases whose reminder mail is due: openable, not
// opened, not announced yet. None without an address.
func (s *Service) DueReminders() []int {
	d, now := s.store.Get(), s.now()

	due := []int{}
	if d.Mail.To == "" {
		return due
	}

	for _, c := range d.Cases {
		if c.NotifiedAt == nil && stateOf(c, d.Settings, now) == calendar.Ready {
			due = append(due, c.N)
		}
	}

	return due
}

// MarkReminded records that the reminder of case n was sent.
func (s *Service) MarkReminded(n int) error {
	now := s.now()
	_, err := s.updateCase(n, func(_ *store.Data, c *store.Case) error {
		c.NotifiedAt = &now
		return nil
	})

	return err
}
