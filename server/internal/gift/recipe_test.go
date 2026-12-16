package gift

import (
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

// giftDay is the day the gift took place, as she gives it.
const giftDay = "2027-03-09"

func TestMakeSouvenir_KeepsItsRecipe(t *testing.T) {
	t.Parallel()

	s, c := openedWithPhotos(t)
	memory := addMemory(t, s, 640, 480)
	hers := c.Content.ReplyPhotoIDs[0]
	turned := store.Crop{X: 0.1, Zoom: 1.5, Rotation: 90}

	_, err := s.MakeSouvenir(1, tinyJPEG(t), &RecipeIn{
		Day:         giftDay,
		GiftCaption: "  Le grand jour ",
		Word:        "Merci !",
		Theme:       themeNight,
		Beside: []*RecipePhotoIn{
			{Photo: hers, Crop: turned, Caption: "Moi, tout là-haut"},
			nil,
			{Photo: memory.ID, Crop: store.Centered},
		},
	})
	if err != nil {
		t.Fatal(err)
	}

	d := s.store.Get()

	r := d.Case(1).Reply.Souvenir.Recipe
	if r == nil || r.Day != giftDay || r.Gift.Caption != "Le grand jour" || r.Word != "Merci !" || r.Theme != themeNight {
		t.Fatalf("recipe = %+v, want it kept, its texts trimmed", r)
	}

	if len(r.Beside) != RecipeSlots || r.Beside[1] != nil {
		t.Fatalf("beside = %v, want 3 slots, the second empty", r.Beside)
	}

	if got := r.Beside[0]; photoID(got.File) != hers || got.Crop != turned || got.Caption != "Moi, tout là-haut" {
		t.Errorf("her photo = %+v, want hers, framed and captioned as sent", got)
	}

	if got := r.Beside[2]; photoID(got.File) != memory.ID {
		t.Errorf("collage photo = %+v, want memory %s", got, memory.ID)
	}
}

func TestMakeSouvenir_KeepsTheCaseAsItWas(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	if _, err := s.MakeSouvenir(1, tinyJPEG(t), &RecipeIn{Day: giftDay, Theme: themeDay}); err != nil {
		t.Fatal(err)
	}

	d := s.store.Get()
	r, set := d.Case(1).Reply.Souvenir.Recipe, d.Settings

	if r.N != 1 || r.Title != giftTitle || r.Lang != set.Lang || r.Accent != set.Accent || r.Birthday != set.StartDate {
		t.Errorf("recipe = %+v, want the case's and the settings' as they are", r)
	}
}

func TestMakeSouvenir_RefusesAWrongRecipe(t *testing.T) {
	t.Parallel()

	long := "Une légende bien trop longue pour un polaroïd"
	tests := []struct {
		name   string
		recipe RecipeIn
		code   string
	}{
		{"no day", RecipeIn{Theme: themeDay}, apierr.DateInvalid},
		{"not a day", RecipeIn{Day: "2027-02-30", Theme: themeDay}, apierr.DateInvalid},
		{"unknown theme", RecipeIn{Day: giftDay, Theme: "pink"}, apierr.RecipeInvalid},
		{"too many photos", RecipeIn{Day: giftDay, Theme: themeDay, Beside: make([]*RecipePhotoIn, RecipeSlots+1)}, apierr.RecipeInvalid},
		{"a photo of nowhere", RecipeIn{Day: giftDay, Theme: themeDay, Beside: []*RecipePhotoIn{{Photo: "memory-nope", Crop: store.Centered}}}, apierr.RecipeInvalid},
		{"gift caption too long", RecipeIn{Day: giftDay, Theme: themeDay, GiftCaption: long}, apierr.FieldTooLong},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			s := opened(t, nil)
			if _, err := s.MakeSouvenir(1, tinyJPEG(t), &tt.recipe); !hasCode(err, tt.code) {
				t.Errorf("MakeSouvenir = %v, want %s", err, tt.code)
			}

			if d := s.store.Get(); d.Case(1).Reply.Souvenir != nil {
				t.Error("a souvenir kept with a wrong recipe")
			}
		})
	}
}

func TestDeleteMemory_KeepsTheFileOfARecipe(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	memory := addMemory(t, s, 640, 480)
	recipe := &RecipeIn{Day: giftDay, Theme: themeDay, Beside: []*RecipePhotoIn{{Photo: memory.ID, Crop: store.Centered}}}

	if _, err := s.MakeSouvenir(1, tinyJPEG(t), recipe); err != nil {
		t.Fatal(err)
	}

	d := s.store.Get()
	file := d.Case(1).Reply.Souvenir.Recipe.Beside[0].File

	if _, err := s.DeleteMemory(memory.ID); err != nil {
		t.Fatal(err)
	}

	if len(s.store.Get().Memories) != 0 {
		t.Error("the photo still in the collage")
	}

	if _, err := s.photos.Stat(file); err != nil {
		t.Errorf("photo %s of a souvenir's recipe gone from disk: %v", file, err)
	}
}

func TestSetPhoto_KeepsTheGiftOfARecipe(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	if _, err := s.SetPhoto(1, Upload{Photo: photoOf(t, 640, 480)}); err != nil {
		t.Fatal(err)
	}

	if _, err := s.MakeSouvenir(1, tinyJPEG(t), &RecipeIn{Day: giftDay, Theme: themeDay}); err != nil {
		t.Fatal(err)
	}

	d := s.store.Get()
	gift := d.Case(1).Reply.Souvenir.Recipe.Gift.File

	if gift == "" || gift != d.Case(1).Photo {
		t.Fatalf("recipe's gift = %q, want the case's photo %q", gift, d.Case(1).Photo)
	}

	if _, err := s.SetPhoto(1, Upload{Photo: photoOf(t, 800, 600)}); err != nil {
		t.Fatal(err)
	}

	if _, err := s.photos.Stat(gift); err != nil {
		t.Errorf("gift %s of a souvenir's recipe gone with a new photo: %v", gift, err)
	}
}

func TestResetCase_TakesTheFilesOnlyItsRecipeKept(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	memory := addMemory(t, s, 640, 480)
	recipe := &RecipeIn{Day: giftDay, Theme: themeDay, Beside: []*RecipePhotoIn{{Photo: memory.ID, Crop: store.Centered}}}

	if _, err := s.MakeSouvenir(1, tinyJPEG(t), recipe); err != nil {
		t.Fatal(err)
	}

	d := s.store.Get()
	file := d.Case(1).Reply.Souvenir.Recipe.Beside[0].File

	if _, err := s.DeleteMemory(memory.ID); err != nil {
		t.Fatal(err)
	}

	if _, err := s.ResetCase(1); err != nil {
		t.Fatal(err)
	}

	if _, err := s.photos.Stat(file); err == nil {
		t.Errorf("photo %s still on disk, with nothing left to show it", file)
	}
}

func TestMemories_OfferHerCaptionWhileUntitled(t *testing.T) {
	t.Parallel()

	s := opened(t, nil)
	memory := addMemory(t, s, 640, 480)
	recipe := &RecipeIn{Day: giftDay, Theme: themeDay, Beside: []*RecipePhotoIn{{Photo: memory.ID, Crop: store.Centered, Caption: "Nous deux"}}}

	if _, err := s.MakeSouvenir(1, tinyJPEG(t), recipe); err != nil {
		t.Fatal(err)
	}

	if got := s.Memories()[0]; got.HerCaption != "Nous deux" || got.Title != "" {
		t.Fatalf("untitled memory = %+v, want her caption offered, no title", got)
	}

	after, err := s.UpdateMemory(memory.ID, MemoryInput{Crop: store.Centered, Title: "Le lac"})
	if err != nil {
		t.Fatal(err)
	}

	if after[0].HerCaption != "" {
		t.Errorf("titled memory = %+v, want no caption offered", after[0])
	}
}
