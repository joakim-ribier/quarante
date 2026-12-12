package gift

import (
	"errors"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

const visitorAddress = "lea@example.org"

func TestCalendar_Countdown(t *testing.T) {
	t.Parallel()
	s := newService(t, func(d *store.Data) {
		write(d, 1, "2027-02-01", giftTitle, true) // today 09:00: passed
		write(d, 2, "2027-02-01", giftTitle, true) // today, at its own hour, 18:00
		d.Case(2).Time = "18:00"
		write(d, 3, "2027-02-02", giftTitle, false) // tomorrow, not activated
	})

	cal := s.Calendar()
	evening := calendar.OpensAt("2027-02-01", "18:00")

	if cal.Cases[0].State != calendar.Ready || !cal.Cases[0].OpensAt.IsZero() {
		t.Errorf("case 1: %s, countdown %v: want ready, none", cal.Cases[0].State, cal.Cases[0].OpensAt)
	}

	if cal.Cases[1].State != calendar.Locked || !cal.Cases[1].OpensAt.Equal(evening) {
		t.Errorf("case 2: %s, countdown %v: want locked, to 18:00", cal.Cases[1].State, cal.Cases[1].OpensAt)
	}

	if !cal.Cases[2].OpensAt.IsZero() {
		t.Error("case 3, not activated: a countdown would end on a closed case")
	}

	if cal.Next != "2027-02-01" || !cal.NextAt.Equal(evening) {
		t.Errorf("next %q at %v: want case 2's", cal.Next, cal.NextAt)
	}
}

func TestDueReminders(t *testing.T) {
	t.Parallel()
	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, true)
		write(d, 2, laterDate, giftTitle, true)
		write(d, 3, dueDate, giftTitle, false)
		write(d, 4, dueDate, giftTitle, true)

		opened := testNow
		d.Case(4).OpenedAt = &opened
	})

	if due := s.DueReminders(); len(due) != 0 {
		t.Fatalf("due %v without an address: want none", due)
	}

	if _, err := s.SetMailTo(visitorAddress); err != nil {
		t.Fatal(err)
	}

	if due := s.DueReminders(); !slices.Equal(due, []int{1}) {
		t.Fatalf("due %v: want case 1 only (2 ahead, 3 not active, 4 opened)", due)
	}

	if err := s.MarkReminded(1); err != nil {
		t.Fatal(err)
	}

	if due := s.DueReminders(); len(due) != 0 {
		t.Fatalf("due %v after the mail: want none", due)
	}
}

func TestReminder_GoesAgain(t *testing.T) {
	t.Parallel()

	reminded := testNow
	s := newService(t, func(d *store.Data) {
		for _, n := range []int{1, 2} {
			write(d, n, dueDate, giftTitle, true)
			d.Case(n).NotifiedAt = &reminded
		}
	})

	if _, err := s.Deactivate(1); err != nil {
		t.Fatal(err)
	}

	c, err := s.UpdateCase(2, CaseInput{Date: laterDate, Title: giftTitle})
	if err != nil {
		t.Fatal(err)
	}

	if c.NotifiedAt != nil {
		t.Error("case 2 moved ahead: its reminder goes again on the new date")
	}

	if c, _ := s.Case(1); c.NotifiedAt != nil {
		t.Error("case 1 taken back: its reminder goes again once activated")
	}
}

func TestCheckReminder(t *testing.T) {
	t.Parallel()

	s := newService(t, func(d *store.Data) {
		write(d, 1, dueDate, giftTitle, true)
		write(d, 2, laterDate, giftTitle, true)
	})

	if err := s.CheckReminder(1); !hasStateCode(err, apierr.MailAddressMissing) {
		t.Errorf("without her address = %v, want %s", err, apierr.MailAddressMissing)
	}

	if _, err := s.SetMailTo(visitorAddress); err != nil {
		t.Fatal(err)
	}

	if err := s.CheckReminder(1); err != nil {
		t.Errorf("a ready case = %v, want it accepted", err)
	}

	if err := s.CheckReminder(2); !hasStateCode(err, apierr.CaseNotReady) {
		t.Errorf("a locked case = %v, want %s", err, apierr.CaseNotReady)
	}

	if err := s.CheckReminder(99); !errors.Is(err, ErrNotFound) {
		t.Errorf("no such case = %v, want ErrNotFound", err)
	}
}

func TestSetMailTo(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)

	for _, bad := range []string{"lea", "lea@example", "Léa <lea@example.org>", "lea@example.org\r\nBcc: x@example.org"} {
		if _, err := s.SetMailTo(bad); !hasCode(err, apierr.MailAddressInvalid) {
			t.Errorf("SetMailTo(%q) = %v, want %s", bad, err, apierr.MailAddressInvalid)
		}
	}

	if to, err := s.SetMailTo("  " + visitorAddress + " "); err != nil || to != visitorAddress {
		t.Errorf("SetMailTo = %q, %v", to, err)
	}

	if to, err := s.SetMailTo(""); err != nil || to != "" || s.MailTo() != "" {
		t.Errorf("SetMailTo(\"\") = %q, %v: want the reminders stopped", to, err)
	}
}

func TestUpdateCase_Time(t *testing.T) {
	t.Parallel()
	s := newService(t, nil)

	if _, err := s.UpdateCase(1, CaseInput{Date: laterDate, Time: "9h"}); err == nil {
		t.Error("time 9h: want an input error")
	}

	c, err := s.UpdateCase(1, CaseInput{Date: laterDate, Time: "07:30"})
	if err != nil {
		t.Fatal(err)
	}

	if want := time.Date(2027, 3, 1, 7, 30, 0, 0, calendar.Location); !c.OpensAt.Equal(want) {
		t.Errorf("opens at %v, want %v", c.OpensAt, want)
	}
}

func TestSetMailFrom(t *testing.T) {
	t.Parallel()

	s := newService(t, nil)
	if s.MailFrom() != "" {
		t.Fatalf("MailFrom = %q, want none set", s.MailFrom())
	}

	for _, bad := range []string{"two\nlines", strings.Repeat("x", maxMailFrom+1)} {
		if _, err := s.SetMailFrom(bad); !hasCode(err, apierr.SenderNameInvalid) {
			t.Errorf("SetMailFrom(%q) = %v, want %s", bad, err, apierr.SenderNameInvalid)
		}
	}

	if from, err := s.SetMailFrom("  Le facteur "); err != nil || from != "Le facteur" || s.MailFrom() != from {
		t.Errorf("SetMailFrom = %q, %v", from, err)
	}

	if from, err := s.SetMailFrom(""); err != nil || from != "" || s.MailFrom() != "" {
		t.Errorf("SetMailFrom(\"\") = %q, %v: want the default one back", from, err)
	}
}
