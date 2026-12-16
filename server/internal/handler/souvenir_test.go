package handler

import (
	"bytes"
	"image"
	"image/jpeg"
	"mime/multipart"
	"net/http"
	"strings"
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/apierr"
)

// postSouvenir sends a souvenir of case 1 and its recipe, as her page
// does; it returns the status and the body.
func postSouvenir(t *testing.T, c *http.Client, url, recipe string) (int, string) {
	t.Helper()

	var picture bytes.Buffer
	if err := jpeg.Encode(&picture, image.NewRGBA(image.Rect(0, 0, 108, 135)), nil); err != nil {
		t.Fatal(err)
	}

	var body bytes.Buffer

	form := multipart.NewWriter(&body)

	part, err := form.CreateFormFile("souvenir", "souvenir-1.jpg")
	if err != nil {
		t.Fatal(err)
	}

	if _, err := part.Write(picture.Bytes()); err != nil {
		t.Fatal(err)
	}

	if err := form.WriteField("recipe", recipe); err != nil {
		t.Fatal(err)
	}

	if err := form.Close(); err != nil {
		t.Fatal(err)
	}

	req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, url+"/api/cases/1/souvenir", &body)
	if err != nil {
		t.Fatal(err)
	}

	req.Header.Set("Content-Type", form.FormDataContentType())

	res, err := c.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close() //nolint:errcheck // read only

	var out bytes.Buffer
	if _, err := out.ReadFrom(res.Body); err != nil {
		t.Fatal(err)
	}

	return res.StatusCode, out.String()
}

func TestMakeSouvenir_WithItsRecipe(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	visitor := s.visitor(t)

	if status, body := call(t, visitor, http.MethodPost, s.url+"/api/cases/1/open", ""); status != http.StatusOK {
		t.Fatalf("open: %d %s", status, body)
	}

	if status, body := postSouvenir(t, visitor, s.url, "{not json"); status != http.StatusBadRequest || !strings.Contains(body, apierr.RecipeInvalid) {
		t.Errorf("unreadable recipe: %d %s, want 400 %s", status, body, apierr.RecipeInvalid)
	}

	recipe := `{"day":"2027-01-16","giftCaption":"Le grand jour","word":"","theme":"dark","beside":[null,null,null]}`
	if status, body := postSouvenir(t, visitor, s.url, recipe); status != http.StatusOK || !strings.Contains(body, `"souvenir"`) {
		t.Errorf("souvenir and its recipe: %d %s, want it made", status, body)
	}
}

func TestPutReply_KeepsHerDraft(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	visitor := s.visitor(t)

	if status, body := call(t, visitor, http.MethodPost, s.url+"/api/cases/1/open", ""); status != http.StatusOK {
		t.Fatalf("open: %d %s", status, body)
	}

	reply := `{"heart":false,"word":"","draft":{"day":"2027-01-16","giftCaption":"Le grand jour","beside":[null,null,null]}}`

	status, body := call(t, visitor, http.MethodPut, s.url+"/api/cases/1/reply", reply)
	want := `"draft":{"day":"2027-01-16","giftCaption":"Le grand jour","beside":[null,null,null]}`

	if status != http.StatusOK || !strings.Contains(body, want) {
		t.Errorf("reply with a draft: %d %s, want it back", status, body)
	}

	wrong := `{"heart":false,"word":"","draft":{"day":"demain","giftCaption":"","beside":[]}}`
	if status, body := call(t, visitor, http.MethodPut, s.url+"/api/cases/1/reply", wrong); status != http.StatusBadRequest || !strings.Contains(body, apierr.DateInvalid) {
		t.Errorf("wrong draft: %d %s, want 400 %s", status, body, apierr.DateInvalid)
	}
}

func TestPutCase_GiftDayForHerSouvenir(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)

	gift := `{"date":"2027-01-16","time":"","giftDay":"2027-02-14","title":"SECRET-ONE","message":"","kind":""}`
	if status, body := call(t, s.admin(t), http.MethodPut, s.url+"/api/admin/cases/1", gift); status != http.StatusOK || !strings.Contains(body, `"giftDay":"2027-02-14"`) {
		t.Fatalf("gift day: %d %s, want it back", status, body)
	}

	status, body := call(t, s.visitor(t), http.MethodPost, s.url+"/api/cases/1/open", "")
	if status != http.StatusOK || !strings.Contains(body, `"giftDay":"2027-02-14"`) {
		t.Errorf("her opened case: %d %s, want its gift day", status, body)
	}
}
