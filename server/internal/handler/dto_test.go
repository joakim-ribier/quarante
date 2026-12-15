package handler

import (
	"fmt"
	"reflect"
	"testing"
	"time"

	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/gift"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

func TestToCalendarPagePhotoLinks(t *testing.T) {
	t.Parallel()

	cal := gift.Calendar{
		Cases:    []gift.VisitorCase{{N: 1, State: calendar.Open, Content: &gift.Content{PhotoID: "p1"}}},
		Memories: []gift.MemoryView{{ID: "m1"}},
	}

	tests := []struct {
		name          string
		prefix        string
		expectedPhoto string
		expectedMemo  string
		expectedThumb string
	}{
		{
			name: "hers", prefix: visitorPrefix,
			expectedPhoto: "/api/photos/1?v=p1", expectedMemo: "/api/memories/m1", expectedThumb: "/api/memories/m1/thumb",
		},
		{
			name: "the admin's preview", prefix: adminPrefix,
			expectedPhoto: "/api/admin/photos/1?v=p1", expectedMemo: "/api/admin/memories/m1", expectedThumb: "/api/admin/memories/m1/thumb",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			page := toCalendarPage(cal, tt.prefix)
			if got := page.Cases[0].Photo; got != tt.expectedPhoto {
				t.Errorf("photo: got %q, want %q", got, tt.expectedPhoto)
			}

			if got := page.Memories[0].URL; got != tt.expectedMemo {
				t.Errorf("memory: got %q, want %q", got, tt.expectedMemo)
			}

			if got := page.Memories[0].Thumb; got != tt.expectedThumb {
				t.Errorf("memory's thumbnail: got %q, want %q", got, tt.expectedThumb)
			}
		})
	}
}

func TestToCalendarPageSouvenirs(t *testing.T) {
	t.Parallel()

	made := time.Date(2027, time.January, 3, 20, 0, 0, 0, calendar.Location)
	kept := store.Reply{At: made, Souvenir: &store.Souvenir{File: "s3.jpg", At: made}}
	cal := gift.Calendar{Cases: []gift.VisitorCase{
		{N: 1, State: calendar.Open, Content: &gift.Content{}},
		{N: 2, State: calendar.Open, Content: &gift.Content{Reply: store.Reply{At: made}}},
		{N: 3, State: calendar.Open, Content: &gift.Content{Reply: kept}},
		{N: 4, State: calendar.Ready},
	}}

	// Only the cases with one, with the same address as on their page.
	want := []keptSouvenir{{
		N:     3,
		URL:   fmt.Sprintf("/api/souvenirs/3?v=%d", made.Unix()),
		Thumb: fmt.Sprintf("/api/souvenirs/3/thumb?v=%d", made.Unix()),
		At:    made,
	}}
	if got := toCalendarPage(cal, visitorPrefix).Souvenirs; !reflect.DeepEqual(got, want) {
		t.Errorf("souvenirs: got %+v, want %+v", got, want)
	}

	if got := toCalendarPage(gift.Calendar{}, visitorPrefix).Souvenirs; got == nil || len(got) != 0 {
		t.Errorf("no souvenir: got %#v, want an empty list", got)
	}
}
