package gift

import (
	"slices"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
	"github.com/joakim-ribier/quarante/server/internal/store"
)

const (
	// RecipeSlots is how many photos a souvenir lays by the gift (ui:
	// lib/capture, BESIDE_SLOTS).
	RecipeSlots = 3
	// maxCaption is a polaroid's band on one line (ui: PictureWords).
	maxCaption = 30
)

// The picture's themes (ui: lib/theme).
const (
	themeDay   = "notebook"
	themeNight = "dark"
)

// RecipeIn is a souvenir's recipe as the page sends it: its photos by id,
// hers or the collage's.
type RecipeIn struct {
	Day         string           `json:"day"`
	GiftCaption string           `json:"giftCaption"`
	Word        string           `json:"word"`
	Theme       string           `json:"theme"`
	Beside      []*RecipePhotoIn `json:"beside"`
}

// RecipePhotoIn is a photo of a recipe: its id, framing and caption.
type RecipePhotoIn struct {
	Photo   string     `json:"photo"`
	Crop    store.Crop `json:"crop"`
	Caption string     `json:"caption"`
}

// recipeOf checks in, sent for case c, and names its photos by file: each
// is one of hers on c or in the collage. The rest is the case's and the
// settings', taken here as they are: the page's word on them is not needed.
func recipeOf(d *store.Data, c *store.Case, in RecipeIn) (*store.Recipe, error) {
	if err := checkDate(in.Day, true); err != nil {
		return nil, err
	}

	if in.Theme != themeDay && in.Theme != themeNight || len(in.Beside) > RecipeSlots {
		return nil, &InputError{Code: apierr.RecipeInvalid}
	}

	if err := checkTexts(
		textRule{value: &in.GiftCaption, field: "giftCaption", maxRunes: maxCaption},
		textRule{value: &in.Word, field: "word", maxRunes: maxReplyWord},
	); err != nil {
		return nil, err
	}

	set := d.Settings

	r := &store.Recipe{
		N: c.N, Title: c.Title, Message: c.Message,
		Gift:   store.RecipePhoto{File: c.Photo, Crop: c.PhotoCrop, Caption: in.GiftCaption},
		Sender: set.Sender, Recipient: set.Recipient, Birthday: set.StartDate, Lang: set.Lang, Accent: set.Accent,
		Day: in.Day, Word: in.Word, Theme: in.Theme,
	}
	for _, p := range in.Beside {
		if p == nil {
			r.Beside = append(r.Beside, nil)
			continue
		}

		file, ok := fileOf(d, c, p.Photo)
		if !ok {
			return nil, &InputError{Code: apierr.RecipeInvalid}
		}

		if err := checkCrop(p.Crop); err != nil {
			return nil, err
		}

		if err := checkTexts(textRule{value: &p.Caption, field: "caption", maxRunes: maxCaption}); err != nil {
			return nil, err
		}

		r.Beside = append(r.Beside, &store.RecipePhoto{File: file, Crop: p.Crop, Caption: p.Caption})
	}

	return r, nil
}

// fileOf finds the file of photo id among her photos of c, then the
// collage's.
func fileOf(d *store.Data, c *store.Case, id string) (string, bool) {
	isID := func(file string) bool { return photoID(file) == id }

	if i := slices.IndexFunc(c.Reply.Photos, func(p store.ReplyPhoto) bool { return isID(p.File) }); i >= 0 {
		return c.Reply.Photos[i].File, true
	}

	if i := slices.IndexFunc(d.Memories, func(m store.Memory) bool { return isID(m.File) }); i >= 0 {
		return d.Memories[i].File, true
	}

	return "", false
}

// herCaption is the first caption she wrote on photo in a souvenir, by
// case; "" if she wrote none.
func herCaption(cases []store.Case, photo string) string {
	for _, c := range cases {
		s := c.Reply.Souvenir
		if s == nil || s.Recipe == nil {
			continue
		}

		for _, p := range s.Recipe.Beside {
			if p != nil && p.File == photo && p.Caption != "" {
				return p.Caption
			}
		}
	}

	return ""
}

// recipeFiles are the photos r has, the gift's and those by it; none
// without a recipe.
func recipeFiles(r *store.Recipe) []string {
	if r == nil {
		return nil
	}

	files := []string{r.Gift.File}
	for _, p := range r.Beside {
		if p != nil {
			files = append(files, p.File)
		}
	}

	return files
}

// inRecipe tells whether a souvenir's recipe has photo, the gift's or one
// by it.
func inRecipe(c store.Case, photo string) bool {
	s := c.Reply.Souvenir
	if s == nil || s.Recipe == nil {
		return false
	}

	return slices.Contains(recipeFiles(s.Recipe), photo)
}
