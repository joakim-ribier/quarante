package calendar

import (
	"testing"
	"time"
)

const day = "2027-01-16"

const nine = "09:00"

// opens9 is day at 09:00 in Réunion: 05:00 UTC.
var opens9 = OpensAt(day, nine)

func TestOpensAt(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name     string
		date     string
		clock    string
		expected time.Time
	}{
		{name: "nine in reunion", date: day, clock: nine, expected: time.Date(2027, 1, 16, 5, 0, 0, 0, time.UTC)},
		{name: "midnight", date: day, clock: "00:00", expected: time.Date(2027, 1, 15, 20, 0, 0, 0, time.UTC)},
		{name: "no date", date: "", clock: nine},
		{name: "bad clock", date: day, clock: "9h"},
		{name: "bad date", date: "2027-02-30", clock: nine},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if got := OpensAt(tt.date, tt.clock); !got.Equal(tt.expected) {
				t.Errorf("OpensAt(%q, %q) = %v, want %v", tt.date, tt.clock, got, tt.expected)
			}
		})
	}
}

func TestValidClock(t *testing.T) {
	t.Parallel()

	for clock, expected := range map[string]bool{nine: true, "23:59": true, "24:00": false, "9:00": false, "": false} {
		if got := ValidClock(clock); got != expected {
			t.Errorf("ValidClock(%q) = %t, want %t", clock, got, expected)
		}
	}
}

func TestStateOf(t *testing.T) {
	t.Parallel()

	before := opens9.Add(-time.Second)

	tests := []struct {
		name     string
		opens    time.Time
		active   bool
		opened   bool
		now      time.Time
		expected State
	}{
		{name: "one second before its hour", opens: opens9, active: true, now: before, expected: Locked},
		{name: "at its hour", opens: opens9, active: true, now: opens9, expected: Ready},
		{name: "hour reached but not activated", opens: opens9, now: opens9, expected: Locked},
		{name: "no date", active: true, now: opens9, expected: Locked},
		{name: "opened stays open", opens: OpensAt("2030-01-01", nine), opened: true, now: opens9, expected: Open},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if got := StateOf(tt.opens, tt.active, tt.opened, tt.now); got != tt.expected {
				t.Errorf("StateOf(%v, %t, %t) = %s, want %s", tt.opens, tt.active, tt.opened, got, tt.expected)
			}
		})
	}
}

func TestStatusOf(t *testing.T) {
	t.Parallel()

	now := time.Date(2027, 2, 1, 12, 0, 0, 0, Location)
	ahead := OpensAt("2027-03-01", nine)

	tests := []struct {
		name     string
		opens    time.Time
		active   bool
		opened   bool
		expected Status
	}{
		{name: "no date", expected: Todo},
		{name: "date ahead", opens: ahead, expected: Todo},
		{name: "activated ahead", opens: ahead, active: true, expected: Waiting},
		{name: "date passed not activated", opens: opens9, expected: Late},
		{name: "openable", opens: opens9, active: true, expected: Openable},
		{name: "opened", opens: opens9, active: true, opened: true, expected: Opened},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if got := StatusOf(tt.opens, tt.active, tt.opened, now); got != tt.expected {
				t.Errorf("StatusOf(%v, %t, %t) = %s, want %s", tt.opens, tt.active, tt.opened, got, tt.expected)
			}
		})
	}
}

func TestReached(t *testing.T) {
	t.Parallel()

	if Reached(time.Time{}, opens9) {
		t.Error("Reached(zero) = true, want false")
	}

	if !Reached(opens9, opens9) {
		t.Error("Reached(at its instant) = false, want true")
	}
}
