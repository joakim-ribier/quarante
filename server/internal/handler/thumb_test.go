package handler

import (
	"bytes"
	"encoding/json"
	"image"
	"image/jpeg"
	"mime/multipart"
	"net/http"
	"strings"
	"testing"

	"github.com/joakim-ribier/quarante/server/internal/thumb"
)

// postMemory sends a w x h photo to the collage, as the admin's page does.
func postMemory(t *testing.T, c *http.Client, url string, w, h int) {
	t.Helper()

	var photo bytes.Buffer
	if err := jpeg.Encode(&photo, image.NewRGBA(image.Rect(0, 0, w, h)), nil); err != nil {
		t.Fatal(err)
	}

	var body bytes.Buffer

	form := multipart.NewWriter(&body)

	part, err := form.CreateFormFile("photo", "photo.jpg")
	if err != nil {
		t.Fatal(err)
	}

	if _, err := part.Write(photo.Bytes()); err != nil {
		t.Fatal(err)
	}

	if err := form.Close(); err != nil {
		t.Fatal(err)
	}

	req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, url+"/api/admin/memories", &body)
	if err != nil {
		t.Fatal(err)
	}

	req.Header.Set("Content-Type", form.FormDataContentType())

	res, err := c.Do(req)
	if err != nil {
		t.Fatal(err)
	}

	if err := res.Body.Close(); err != nil {
		t.Fatal(err)
	}

	if res.StatusCode != http.StatusOK {
		t.Fatalf("post memory: %d", res.StatusCode)
	}
}

func TestMemoryThumb(t *testing.T) {
	t.Parallel()
	s := newTestServer(t)
	admin := s.admin(t)

	postMemory(t, admin, s.url, 1200, 900)

	status, body := call(t, admin, http.MethodGet, s.url+"/api/admin/memories", "")
	if status != http.StatusOK {
		t.Fatalf("list memories: %d", status)
	}

	var memories []memory
	if err := json.Unmarshal([]byte(body), &memories); err != nil {
		t.Fatal(err)
	}

	if len(memories) != 1 || !memories[0].HasThumb || !strings.HasSuffix(memories[0].Thumb, "/thumb") {
		t.Fatalf("memories = %+v, want one with its thumbnail", memories)
	}

	req, err := http.NewRequestWithContext(t.Context(), http.MethodGet, s.url+memories[0].Thumb, nil)
	if err != nil {
		t.Fatal(err)
	}

	res, err := admin.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close() //nolint:errcheck // read only

	if res.StatusCode != http.StatusOK || res.Header.Get("Content-Type") != "image/jpeg" {
		t.Fatalf("thumbnail: %d %s", res.StatusCode, res.Header.Get("Content-Type"))
	}

	cfg, err := jpeg.DecodeConfig(res.Body)
	if err != nil {
		t.Fatal(err)
	}

	if cfg.Width != thumb.Side {
		t.Errorf("thumbnail %d px wide, want %d", cfg.Width, thumb.Side)
	}
}
