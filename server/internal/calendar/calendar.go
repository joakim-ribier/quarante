// Package calendar holds the time rules of the 40 cases: when a case can
// open, the state the visitor sees and the status the admin sees. Time is
// always the server's, read in the Réunion time zone; the browser's clock
// never counts.
package calendar

import (
	"time"
	_ "time/tzdata" // the server may lack the zone database
)

// Count is the number of cases.
const Count = 40

// DateLayout is how a case date is written: a calendar day, no time.
const DateLayout = "2006-01-02"

// ClockLayout is how the hour a case opens is written: "09:00".
const ClockLayout = "15:04"

// Location is the time zone every case date is read in.
var Location = mustLoad("Indian/Reunion")

func mustLoad(name string) *time.Location {
	loc, err := time.LoadLocation(name)
	if err != nil {
		panic(err)
	}

	return loc
}

// State is what the visitor sees of a case.
type State string

const (
	// Locked is a case whose date is not reached, or reached but whose gift
	// is not activated yet.
	Locked State = "locked"
	// Ready is a case whose date is reached and which is activated: it can
	// be opened.
	Ready State = "ready"
	// Open is a case the visitor has opened.
	Open State = "open"
)

// OpensAt is the instant a case dated date opens: clock ("09:00") that day,
// in Réunion. The zero time when the date is not decided yet (empty) or
// either does not read.
func OpensAt(date, clock string) time.Time {
	at, err := time.ParseInLocation(DateLayout+" "+ClockLayout, date+" "+clock, Location)
	if err != nil {
		return time.Time{}
	}

	return at
}

// ValidDate tells whether date is a calendar day (DateLayout).
func ValidDate(date string) bool {
	_, err := time.Parse(DateLayout, date)
	return err == nil
}

// ValidClock tells whether clock is an hour of the day, written as
// ClockLayout: "09:00", not "9:00".
func ValidClock(clock string) bool {
	at, err := time.Parse(ClockLayout, clock)
	return err == nil && at.Format(ClockLayout) == clock
}

// StateOf gives the state of a case opening at opens (zero: no date) at now.
// An opened case stays open whatever its date.
func StateOf(opens time.Time, active, opened bool, now time.Time) State {
	switch {
	case opened:
		return Open
	case active && Reached(opens, now):
		return Ready
	}

	return Locked
}

// Reached tells whether opens has come at now; never for the zero time.
func Reached(opens, now time.Time) bool {
	return !opens.IsZero() && !now.Before(opens)
}

// Status is where a case stands, as the admin sees it.
type Status string

const (
	// Todo is a case without a date, or with a date ahead, not activated.
	Todo Status = "todo"
	// Waiting is a case activated, its date ahead.
	Waiting Status = "waiting"
	// Late is a case whose date is reached but which is not activated.
	Late Status = "late"
	// Openable is a case the visitor can open.
	Openable Status = "ready"
	// Opened is a case the visitor has opened.
	Opened Status = "open"
)

// StatusOf gives the admin's status of a case at now.
func StatusOf(opens time.Time, active, opened bool, now time.Time) Status {
	reached := Reached(opens, now)
	switch {
	case opened:
		return Opened
	case reached && active:
		return Openable
	case reached:
		return Late
	case active:
		return Waiting
	}

	return Todo
}
