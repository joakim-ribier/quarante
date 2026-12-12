package handler

import (
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/calendar"
	"github.com/joakim-ribier/quarante/server/internal/gift"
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
	}{
		{name: "hers", prefix: visitorPrefix, expectedPhoto: "/api/photos/1?v=p1", expectedMemo: "/api/memories/m1"},
		{name: "the admin's preview", prefix: adminPrefix, expectedPhoto: "/api/admin/photos/1?v=p1", expectedMemo: "/api/admin/memories/m1"},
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
		})
	}
}
