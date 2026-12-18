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
	// maxCaption is a caption on her souvenir (ui: lib/look, CAPTION_MAX):
	// as long as a collage's can be, "title · when" (3 runes between), the
	// picture ending it with an ellipsis when it does not fit.
	maxCaption = maxMemoryTitle + 3 + maxMemoryWhen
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

// PageDraft is her souvenir not made yet as the page knows it, both ways:
// its photos by id, hers or the collage's, a nil for an empty place.
type PageDraft struct {
	Day         string            `json:"day"`
	GiftCaption string            `json:"giftCaption"`
	Beside      []*PageDraftPhoto `json:"beside"`
}

// PageDraftPhoto is a photo of a draft: its id and caption.
type PageDraftPhoto struct {
	Photo   string `json:"photo"`
	Caption string `json:"caption"`
}

// pageDraft is d for the page: nil without one. A photo gone since keeps
// its id, for the page to leave out.
func pageDraft(d *store.Draft) *PageDraft {
	if d == nil {
		return nil
	}

	out := &PageDraft{Day: d.Day, GiftCaption: d.GiftCaption, Beside: make([]*PageDraftPhoto, 0, len(d.Beside))}
	for _, p := range d.Beside {
		if p == nil {
			out.Beside = append(out.Beside, nil)
			continue
		}

		out.Beside = append(out.Beside, &PageDraftPhoto{Photo: photoID(p.File), Caption: p.Caption})
	}

	return out
}

// draftOf checks in, sent for case c, as a recipe's texts are. A photo
// gone meanwhile leaves its place empty: a draft is not worth refusing.
func draftOf(d *store.Data, c *store.Case, in PageDraft) (*store.Draft, error) {
	if err := checkDate(in.Day, false); err != nil {
		return nil, err
	}

	if len(in.Beside) > RecipeSlots {
		return nil, &InputError{Code: apierr.RecipeInvalid}
	}

	if err := checkTexts(textRule{value: &in.GiftCaption, field: "giftCaption", maxRunes: maxCaption}); err != nil {
		return nil, err
	}

	draft := &store.Draft{Day: in.Day, GiftCaption: in.GiftCaption, Beside: []*store.DraftPhoto{}}
	for _, p := range in.Beside {
		file, ok := "", false
		if p != nil {
			file, ok = fileOf(d, c, p.Photo)
		}

		if !ok {
			draft.Beside = append(draft.Beside, nil)
			continue
		}

		if err := checkTexts(textRule{value: &p.Caption, field: "caption", maxRunes: maxCaption}); err != nil {
			return nil, err
		}

		draft.Beside = append(draft.Beside, &store.DraftPhoto{File: file, Caption: p.Caption})
	}

	return draft, nil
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
