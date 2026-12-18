package gift

import (
	"errors"
	"os"
	"slices"
	"strings"
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

func TestSetReply_KeepsHerDraft(t *testing.T) {
	t.Parallel()

	s, c := openedWithPhotos(t)
	hers := c.Content.ReplyPhotoIDs[0]
	draft := &PageDraft{
		Day:         giftDay,
		GiftCaption: " Le grand jour ",
		Beside:      []*PageDraftPhoto{{Photo: hers, Caption: photoCaption}, nil, {Photo: "gone"}},
	}

	after, err := s.SetReply(1, ReplyInput{Word: loveWord, Draft: draft})
	if err != nil {
		t.Fatal(err)
	}

	got := after.Content.Draft
	if got == nil || got.Day != giftDay || got.GiftCaption != giftCaption || len(got.Beside) != RecipeSlots {
		t.Fatalf("draft = %+v, want it kept, its texts trimmed", got)
	}

	if p := got.Beside[0]; p == nil || p.Photo != hers || p.Caption != photoCaption {
		t.Errorf("first place = %+v, want her photo, captioned", p)
	}

	if got.Beside[1] != nil || got.Beside[2] != nil {
		t.Errorf("beside = %v, want the empty place and the unknown photo empty", got.Beside)
	}
}

func TestSetReply_LeavesHerDraftWithoutOne(t *testing.T) {
	t.Parallel()

	s, _ := openedWithPhotos(t)
	if _, err := s.SetReply(1, ReplyInput{Draft: &PageDraft{GiftCaption: giftCaption}}); err != nil {
		t.Fatal(err)
	}

	// Her heart alone, from the case's page.
	after, err := s.SetReply(1, ReplyInput{Heart: true, Word: loveWord})
	if err != nil {
		t.Fatal(err)
	}

	if after.Content.Draft == nil || after.Content.Draft.GiftCaption != giftCaption {
		t.Errorf("draft after her heart = %+v, want it kept", after.Content.Draft)
	}
}

// A collage's photo keeps its whole caption on her souvenir, the longest
// title and when it can have.
func TestSetReply_TakesTheLongestCollageCaption(t *testing.T) {
	t.Parallel()

	s, c := openedWithPhotos(t)
	caption := strings.Repeat("é", maxMemoryTitle) + " · " + strings.Repeat("a", maxMemoryWhen)
	draft := PageDraft{Beside: []*PageDraftPhoto{{Photo: c.Content.ReplyPhotoIDs[0], Caption: caption}}}

	if _, err := s.SetReply(1, ReplyInput{Draft: &draft}); err != nil {
		t.Fatalf("SetReply = %v, want it kept", err)
	}
}

func TestSetReply_RefusesAWrongDraft(t *testing.T) {
	t.Parallel()

	s, c := openedWithPhotos(t)
	long := strings.Repeat("a", maxCaption+1)

	tests := []struct {
		name  string
		draft PageDraft
		want  string
	}{
		{name: "bad date", draft: PageDraft{Day: "09/03/2027"}, want: apierr.DateInvalid},
		{name: "too many photos", draft: PageDraft{Beside: make([]*PageDraftPhoto, RecipeSlots+1)}, want: apierr.RecipeInvalid},
		{name: "gift caption too long", draft: PageDraft{GiftCaption: long}, want: apierr.FieldTooLong},
		{
			name:  "photo caption too long",
			draft: PageDraft{Beside: []*PageDraftPhoto{{Photo: c.Content.ReplyPhotoIDs[0], Caption: long}}},
			want:  apierr.FieldTooLong,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if _, err := s.SetReply(1, ReplyInput{Draft: &tt.draft}); !hasCode(err, tt.want) {
				t.Errorf("SetReply = %v, want %s", err, tt.want)
			}
		})
	}
}

func TestMakeSouvenir_EndsHerDraft(t *testing.T) {
	t.Parallel()

	s, _ := openedWithPhotos(t)
	draft := &PageDraft{GiftCaption: giftCaption}

	if _, err := s.SetReply(1, ReplyInput{Draft: draft}); err != nil {
		t.Fatal(err)
	}

	made, err := s.MakeSouvenir(1, tinyJPEG(t), &RecipeIn{Day: giftDay, Theme: themeDay})
	if err != nil {
		t.Fatal(err)
	}

	if made.Content.Draft != nil {
		t.Errorf("draft once made = %+v, want none", made.Content.Draft)
	}

	// The window closing after keeps her word, not a draft.
	after, err := s.SetReply(1, ReplyInput{Word: loveWord, Draft: draft})
	if err != nil {
		t.Fatal(err)
	}

	if after.Content.Draft != nil || after.Content.Reply.Word != loveWord {
		t.Errorf("reply after = %+v, %+v, want her word, no draft", after.Content.Reply, after.Content.Draft)
	}
}

func TestMakeSouvenir_LetsGoOfHerUnlaidPhotos(t *testing.T) {
	t.Parallel()

	s, c := openedWithPhotos(t)
	ids := c.Content.ReplyPhotoIDs
	files := map[string]string{}

	d := s.store.Get()
	for _, p := range d.Case(1).Reply.Photos {
		files[photoID(p.File)] = p.File
	}

	made, err := s.MakeSouvenir(1, tinyJPEG(t), &RecipeIn{
		Day:    giftDay,
		Theme:  themeDay,
		Beside: []*RecipePhotoIn{nil, {Photo: ids[1], Crop: store.Centered}, nil},
	})
	if err != nil {
		t.Fatal(err)
	}

	if got := made.Content.ReplyPhotoIDs; !slices.Equal(got, []string{ids[1]}) {
		t.Errorf("her photos once made = %v, want only the laid one %s", got, ids[1])
	}

	if _, err := s.photos.Stat(files[ids[1]]); err != nil {
		t.Errorf("laid photo: %v, want it kept", err)
	}

	for _, id := range []string{ids[0], ids[2]} {
		if _, err := s.photos.Stat(files[id]); !errors.Is(err, os.ErrNotExist) {
			t.Errorf("unlaid photo %s: %v, want it gone", id, err)
		}
	}
}

func TestMakeSouvenir_WithoutARecipeKeepsHerPhotos(t *testing.T) {
	t.Parallel()

	s, _ := openedWithPhotos(t)

	made, err := s.MakeSouvenir(1, tinyJPEG(t), nil)
	if err != nil {
		t.Fatal(err)
	}

	if got := len(made.Content.ReplyPhotoIDs); got != MaxReplyPhotos {
		t.Errorf("her photos = %d, want all %d: which it shows is not known", got, MaxReplyPhotos)
	}
}
