package gift

import (
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

var accentPattern = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)

// textRule is how long a text field may be, and whether it may be empty.
type textRule struct {
	value    *string
	field    string // its name in the JSON, for the page to word
	maxRunes int
	required bool
}

// check trims the value and refuses it when empty but required, or too long.
func (r textRule) check() error {
	*r.value = strings.TrimSpace(*r.value)
	if r.required && *r.value == "" {
		return &InputError{Code: apierr.FieldRequired, Params: map[string]any{"field": r.field}}
	}

	if utf8.RuneCountInString(*r.value) > r.maxRunes {
		return &InputError{Code: apierr.FieldTooLong, Params: map[string]any{"field": r.field}}
	}

	return nil
}

func checkTexts(rules ...textRule) error {
	for _, r := range rules {
		if err := r.check(); err != nil {
			return err
		}
	}

	return nil
}

// checkDate refuses a date that is not a calendar day; empty passes unless
// required.
func checkDate(date string, required bool) error {
	if date == "" && !required {
		return nil
	}

	if !calendar.ValidDate(date) {
		return &InputError{Code: apierr.DateInvalid}
	}

	return nil
}

// checkClock refuses an hour that is not one ("09:00"); empty passes
// unless required.
func checkClock(clock string, required bool) error {
	if clock == "" && !required {
		return nil
	}

	if !calendar.ValidClock(clock) {
		return &InputError{Code: apierr.TimeInvalid}
	}

	return nil
}

func validateSettings(s *store.Settings) error {
	err := checkTexts(
		textRule{value: &s.Recipient, field: "recipient", maxRunes: 40, required: true},
		textRule{value: &s.Sender, field: "sender", maxRunes: 40, required: true},
		textRule{value: &s.Subtitle, field: "subtitle", maxRunes: 200},
		textRule{value: &s.Note, field: "note", maxRunes: 160},
		textRule{value: &s.Signature, field: "signature", maxRunes: 80},
		textRule{value: &s.Initials, field: "initials", maxRunes: 3, required: true},
	)
	if err != nil {
		return err
	}

	if err := checkDate(s.StartDate, true); err != nil {
		return err
	}

	if err := checkClock(s.OpenTime, true); err != nil {
		return err
	}

	if !accentPattern.MatchString(s.Accent) {
		return &InputError{Code: apierr.ColorInvalid}
	}

	if s.Background != store.BackgroundPaper && s.Background != store.BackgroundCollage {
		return &InputError{Code: apierr.BackgroundInvalid}
	}

	if !slices.Contains(store.Langs, s.Lang) {
		return &InputError{Code: apierr.LangInvalid}
	}

	return nil
}

// The words on a memory's polaroid: one short line under a 170 px photo
// (ui: lib/look). A souvenir's captions follow them (maxCaption).
const (
	maxMemoryTitle = 30
	maxMemoryWhen  = 20
)

func validateMemory(in *MemoryInput) error {
	if err := checkCrop(in.Crop); err != nil {
		return err
	}

	return checkTexts(
		textRule{value: &in.Title, field: "title", maxRunes: maxMemoryTitle},
		textRule{value: &in.When, field: "when", maxRunes: maxMemoryWhen},
	)
}

func validateCase(in *CaseInput) error {
	if err := checkDate(in.Date, false); err != nil {
		return err
	}

	if err := checkDate(in.GiftDay, false); err != nil {
		return err
	}

	if err := checkClock(in.Time, false); err != nil {
		return err
	}

	return checkTexts(
		textRule{value: &in.Title, field: "title", maxRunes: 80},
		textRule{value: &in.Message, field: "message", maxRunes: 2000},
		textRule{value: &in.Kind, field: "kind", maxRunes: 80},
	)
}
