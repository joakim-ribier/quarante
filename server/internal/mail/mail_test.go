package mail

import (
	"bytes"
	"encoding/base64"
	"errors"
	"io"
	"mime"
	"mime/multipart"
	"mime/quotedprintable"
	"net/mail"
	"strings"
	"testing"
	"time"
)

const smtpHost = "smtp.example.org"

func address(t *testing.T, s string) *mail.Address {
	t.Helper()

	a, err := mail.ParseAddress(s)
	if err != nil {
		t.Fatal(err)
	}

	return a
}

func TestCompose(t *testing.T) {
	t.Parallel()

	from, replyTo, to := address(t, "quarante <noreply@example.org>"), address(t, "me@example.org"), address(t, "you@example.org")
	m := Message{To: to.Address, Subject: "La case 12 t'attend\r\nBcc: x@example.org", Text: "Bonjour é", HTML: "<p>Bonjour é</p>"}

	raw, err := compose(from, replyTo, to, m, time.Date(2027, 1, 16, 9, 0, 0, 0, time.UTC))
	if err != nil {
		t.Fatal(err)
	}

	msg, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}

	subject, err := new(mime.WordDecoder).DecodeHeader(msg.Header.Get("Subject"))
	if err != nil {
		t.Fatal(err)
	}

	if subject != "La case 12 t'attend  Bcc: x@example.org" || msg.Header.Get("Bcc") != "" {
		t.Errorf("subject %q, bcc %q: a line break must not start a header", subject, msg.Header.Get("Bcc"))
	}

	if got := msg.Header.Get("Reply-To"); got != "<me@example.org>" {
		t.Errorf("Reply-To = %q", got)
	}

	if id := msg.Header.Get("Message-ID"); !strings.HasSuffix(id, "@example.org>") {
		t.Errorf("Message-ID = %q, want one on the sender's domain", id)
	}

	_, params, err := mime.ParseMediaType(msg.Header.Get("Content-Type"))
	if err != nil {
		t.Fatal(err)
	}

	parts := multipart.NewReader(msg.Body, params["boundary"])

	for _, expected := range []string{"Bonjour é", "<p>Bonjour é</p>"} {
		p, err := parts.NextPart() // decodes quoted-printable
		if err != nil {
			t.Fatal(err)
		}

		body, _ := io.ReadAll(p)
		if string(body) != expected {
			t.Errorf("part = %q, want %q", body, expected)
		}
	}
}

func TestCompose_TextOnly(t *testing.T) {
	t.Parallel()

	from, to := address(t, "noreply@example.org"), address(t, "you@example.org")

	raw, err := compose(from, nil, to, Message{To: to.Address, Subject: "s", Text: "t"}, time.Now())
	if err != nil {
		t.Fatal(err)
	}

	msg, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}

	if got := msg.Header.Get("Content-Type"); !strings.HasPrefix(got, "text/plain") {
		t.Errorf("Content-Type = %q, want text/plain", got)
	}

	body, _ := io.ReadAll(quotedprintable.NewReader(msg.Body))
	if string(body) != "t" {
		t.Errorf("body = %q, want the text", body)
	}
}

// The picture the tests send: its name and type.
const (
	pictureName = "case-2.jpg"
	jpegType    = "image/jpeg"
)

func TestCompose_Files(t *testing.T) {
	t.Parallel()

	from, to := address(t, "noreply@example.org"), address(t, "you@example.org")
	photo := bytes.Repeat([]byte{0xff, 0xd8, 0x00, 0x42}, 100) // longer than a base64 line
	m := Message{To: to.Address, Subject: "s", Text: "Bonjour", HTML: "<p>Bonjour</p>", Files: []File{{Name: pictureName, Type: jpegType, Data: photo}}}

	raw, err := compose(from, nil, to, m, time.Now())
	if err != nil {
		t.Fatal(err)
	}

	msg, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}

	kind, params, err := mime.ParseMediaType(msg.Header.Get("Content-Type"))
	if err != nil || kind != "multipart/mixed" {
		t.Fatalf("Content-Type = %q (%v), want multipart/mixed", kind, err)
	}

	parts := multipart.NewReader(msg.Body, params["boundary"])

	body, err := parts.NextPart()
	if err != nil {
		t.Fatal(err)
	}

	if kind, _, _ := mime.ParseMediaType(body.Header.Get("Content-Type")); kind != "multipart/alternative" {
		t.Errorf("first part = %q, want the text and the HTML", kind)
	}

	file, err := parts.NextPart()
	if err != nil {
		t.Fatal(err)
	}

	if file.FileName() != pictureName || file.Header.Get("Content-Type") != `image/jpeg; name="`+pictureName+`"` {
		t.Errorf("file %q, type %q", file.FileName(), file.Header.Get("Content-Type"))
	}

	data, err := io.ReadAll(base64.NewDecoder(base64.StdEncoding, file))
	if err != nil || !bytes.Equal(data, photo) {
		t.Errorf("file data = %d bytes (%v), want the photo back", len(data), err)
	}
}

func TestNew(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name    string
		cfg     Config
		isValid bool
	}{
		{name: "complete", cfg: Config{Host: smtpHost, User: "u", Password: "p", From: "q <noreply@example.org>"}, isValid: true},
		{name: "no password", cfg: Config{Host: smtpHost, User: "u", From: "noreply@example.org"}},
		{name: "bad from", cfg: Config{Host: smtpHost, User: "u", Password: "p", From: "noreply"}},
		{name: "bad reply-to", cfg: Config{Host: smtpHost, User: "u", Password: "p", From: "noreply@example.org", ReplyTo: "me"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			if _, err := New(tt.cfg); (err == nil) != tt.isValid {
				t.Errorf("New() error = %v, want valid %t", err, tt.isValid)
			}
		})
	}
}

func TestCompose_Inline(t *testing.T) {
	t.Parallel()

	from, to := address(t, "noreply@example.org"), address(t, "you@example.org")
	photo := []byte("jpeg")
	shown := File{Name: pictureName, Type: jpegType, ID: "souvenir", Data: photo}
	m := Message{
		To: to.Address, Subject: "s", Text: "Bonjour", HTML: `<img src="cid:souvenir">`,
		Inline: []File{shown}, Files: []File{{Name: pictureName, Type: jpegType, Data: photo}},
	}

	raw, err := compose(from, nil, to, m, time.Now())
	if err != nil {
		t.Fatal(err)
	}

	msg, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}

	// mixed: the related part (the body and its picture), then the file.
	mixed := partsOf(t, msg.Header.Get("Content-Type"), msg.Body)
	if len(mixed) != 2 || mixed[1].kind != jpegType || mixed[1].disposition != "attachment" {
		t.Fatalf("mixed = %+v, want the body then the file attached", mixed)
	}

	related := partsOf(t, mixed[0].header, bytes.NewReader(mixed[0].body))
	if len(related) != 2 || !strings.HasPrefix(related[0].header, "multipart/alternative") {
		t.Fatalf("related = %+v, want the text and HTML, then the picture", related)
	}

	if p := related[1]; p.disposition != "inline" || p.id != "<souvenir>" {
		t.Errorf("picture = %+v, want inline as <souvenir>", p)
	}
}

func TestCompose_FromName(t *testing.T) {
	t.Parallel()

	from, to := address(t, "noreply@example.org"), address(t, "you@example.org")
	m := Message{To: to.Address, FromName: "Ton calendrier des 40 ans", Subject: "s", Text: "Bonjour"}

	raw, err := compose(from, nil, to, m, time.Now())
	if err != nil {
		t.Fatal(err)
	}

	msg, err := mail.ReadMessage(bytes.NewReader(raw))
	if err != nil {
		t.Fatal(err)
	}

	sender, err := msg.Header.AddressList("From")
	if err != nil || len(sender) != 1 || sender[0].Name != m.FromName || sender[0].Address != from.Address {
		t.Errorf("From = %v (%v), want the name given at the address set", sender, err)
	}
}

// mimePart is what the tests read of a part.
type mimePart struct {
	header, kind, disposition, id string
	body                          []byte
}

// partsOf reads the parts of a multipart body of type header.
func partsOf(t *testing.T, header string, body io.Reader) []mimePart {
	t.Helper()

	_, params, err := mime.ParseMediaType(header)
	if err != nil {
		t.Fatal(err)
	}

	var parts []mimePart

	r := multipart.NewReader(body, params["boundary"])
	for {
		p, err := r.NextRawPart()
		if errors.Is(err, io.EOF) {
			return parts
		}

		if err != nil {
			t.Fatal(err)
		}

		b, _ := io.ReadAll(p)
		kind, _, _ := mime.ParseMediaType(p.Header.Get("Content-Type"))
		disposition, _, _ := mime.ParseMediaType(p.Header.Get("Content-Disposition"))
		parts = append(parts, mimePart{header: p.Header.Get("Content-Type"), kind: kind, disposition: disposition, id: p.Header.Get("Content-ID"), body: b})
	}
}
