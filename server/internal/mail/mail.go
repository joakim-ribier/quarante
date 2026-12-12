// Package mail sends mail through an SMTP server: a message in text and
// HTML, with pictures shown in it and files attached if need be, to one
// address. It knows nothing of the app that uses it: it is
// meant to be shared (quarante, hashboard).
package mail

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/tls"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"mime"
	"mime/multipart"
	"mime/quotedprintable"
	"net"
	"net/mail"
	"net/smtp"
	"net/textproto"
	"strconv"
	"strings"
	"time"
)

// The headers naming what a part holds, and how its content is encoded.
const (
	contentType      = "Content-Type"
	transferEncoding = "Content-Transfer-Encoding"
)

// Message is one mail to one address.
type Message struct {
	To string
	// FromName is the sender's name as shown; empty: Config.From's.
	FromName string
	Subject  string
	// Text is the plain version, for the clients that do not show HTML.
	Text string
	// HTML is the rich version; empty: text only.
	HTML string
	// Inline are pictures the HTML shows, each as "cid:" and its ID.
	Inline []File
	// Files go with it, attached.
	Files []File
}

// File is a file a message carries.
type File struct {
	// Name is what the client offers to save it as.
	Name string
	// Type is its media type: "image/jpeg".
	Type string
	// ID names a picture shown in the HTML (Message.Inline).
	ID   string
	Data []byte
}

// Sender sends a message.
type Sender interface {
	Send(ctx context.Context, m Message) error
}

// Config is the SMTP server and the sender's address.
type Config struct {
	Host string
	// Port is 587 (STARTTLS, the default) or 465 (TLS from the start).
	Port     int
	User     string
	Password string
	// From is the sender's address, with a name or not: each message may
	// show its own (Message.FromName).
	From string
	// ReplyTo is where replies go; empty: to From.
	ReplyTo string
}

// IsSet tells whether the server is given at all.
func (c Config) IsSet() bool {
	return c.Host != ""
}

// SMTP sends through an SMTP server. Its connection is always encrypted:
// a server that does not offer STARTTLS is refused.
type SMTP struct {
	cfg     Config
	from    *mail.Address
	replyTo *mail.Address
	timeout time.Duration
}

// New checks cfg and returns a sender over it.
func New(cfg Config) (*SMTP, error) {
	if cfg.Port == 0 {
		cfg.Port = 587
	}

	if cfg.Host == "" || cfg.User == "" || cfg.Password == "" {
		return nil, errors.New("mail: host, user and password are required")
	}

	from, err := mail.ParseAddress(cfg.From)
	if err != nil {
		return nil, fmt.Errorf("mail: from %q: %w", cfg.From, err)
	}

	s := &SMTP{cfg: cfg, from: from, timeout: 30 * time.Second}
	if cfg.ReplyTo != "" {
		if s.replyTo, err = mail.ParseAddress(cfg.ReplyTo); err != nil {
			return nil, fmt.Errorf("mail: reply-to %q: %w", cfg.ReplyTo, err)
		}
	}

	return s, nil
}

// Send sends m, within ctx's deadline or 30 seconds.
func (s *SMTP) Send(ctx context.Context, m Message) error {
	to, err := mail.ParseAddress(m.To)
	if err != nil {
		return fmt.Errorf("mail: to: %w", err)
	}

	body, err := compose(s.from, s.replyTo, to, m, time.Now())
	if err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(ctx, s.timeout)
	defer cancel()

	c, err := s.dial(ctx)
	if err != nil {
		return err
	}
	defer c.Close() //nolint:errcheck // after Quit, or on an error already returned

	if err := s.deliver(c, to.Address, body); err != nil {
		return fmt.Errorf("mail: %w", err)
	}

	return nil
}

// dial connects and encrypts: TLS from the start on 465, STARTTLS otherwise.
func (s *SMTP) dial(ctx context.Context) (*smtp.Client, error) {
	addr := net.JoinHostPort(s.cfg.Host, strconv.Itoa(s.cfg.Port))
	tlsConfig := &tls.Config{ServerName: s.cfg.Host, MinVersion: tls.VersionTLS12}

	var (
		conn net.Conn
		err  error
	)

	if s.cfg.Port == 465 {
		conn, err = (&tls.Dialer{Config: tlsConfig}).DialContext(ctx, "tcp", addr)
	} else {
		conn, err = (&net.Dialer{}).DialContext(ctx, "tcp", addr)
	}

	if err != nil {
		return nil, fmt.Errorf("mail: connect %s: %w", addr, err)
	}

	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline) // a dead connection then fails the next step
	}

	c, err := smtp.NewClient(conn, s.cfg.Host)
	if err != nil {
		_ = conn.Close()
		return nil, fmt.Errorf("mail: greeting: %w", err)
	}

	if s.cfg.Port != 465 {
		if ok, _ := c.Extension("STARTTLS"); !ok {
			_ = c.Close()
			return nil, errors.New("mail: the server does not offer STARTTLS")
		}

		if err := c.StartTLS(tlsConfig); err != nil {
			_ = c.Close()
			return nil, fmt.Errorf("mail: starttls: %w", err)
		}
	}

	return c, nil
}

func (s *SMTP) deliver(c *smtp.Client, to string, body []byte) error {
	if err := c.Auth(smtp.PlainAuth("", s.cfg.User, s.cfg.Password, s.cfg.Host)); err != nil {
		return fmt.Errorf("auth: %w", err)
	}

	if err := c.Mail(s.from.Address); err != nil {
		return fmt.Errorf("from: %w", err)
	}

	if err := c.Rcpt(to); err != nil {
		return fmt.Errorf("to: %w", err)
	}

	w, err := c.Data()
	if err != nil {
		return fmt.Errorf("data: %w", err)
	}

	if _, err := w.Write(body); err != nil {
		return fmt.Errorf("data: %w", err)
	}

	if err := w.Close(); err != nil {
		return fmt.Errorf("data: %w", err)
	}

	return c.Quit()
}

// compose writes the whole message: headers, then the text and the HTML as
// alternatives, the pictures the HTML shows with them, and the files after.
func compose(from, replyTo, to *mail.Address, m Message, now time.Time) ([]byte, error) {
	var b bytes.Buffer

	id, err := messageID(from.Address)
	if err != nil {
		return nil, err
	}

	if m.FromName != "" {
		from = &mail.Address{Name: oneLine(m.FromName), Address: from.Address}
	}

	header := func(k, v string) { fmt.Fprintf(&b, "%s: %s\r\n", k, v) }
	header("From", from.String())
	header("To", to.String())

	if replyTo != nil {
		header("Reply-To", replyTo.String())
	}

	header("Subject", mime.QEncoding.Encode("utf-8", oneLine(m.Subject)))
	header("Date", now.Format(time.RFC1123Z))
	header("Message-ID", id)
	header("MIME-Version", "1.0")

	body, err := bodyOf(m)
	if err != nil {
		return nil, err
	}

	// The pictures with what shows them, then the files after both.
	if len(m.Inline) > 0 {
		body = multipartOf("multipart/related", append([]part{body}, fileParts(m.Inline, "inline")...))
	}

	if len(m.Files) > 0 {
		body = multipartOf("multipart/mixed", append([]part{body}, fileParts(m.Files, "attachment")...))
	}

	for _, k := range []string{contentType, transferEncoding} {
		if v := body.header.Get(k); v != "" {
			header(k, v)
		}
	}

	b.WriteString("\r\n")
	b.Write(body.content)

	return b.Bytes(), nil
}

// part is a piece of a message: its headers and its content, encoded.
type part struct {
	header  textproto.MIMEHeader
	content []byte
}

// bodyOf is the text, or the text and the HTML as alternatives.
func bodyOf(m Message) (part, error) {
	text, err := textPart("text/plain", m.Text)
	if err != nil || m.HTML == "" {
		return text, err
	}

	html, err := textPart("text/html", m.HTML)
	if err != nil {
		return part{}, err
	}

	return multipartOf("multipart/alternative", []part{text, html}), nil
}

// textPart is s in quoted-printable (UTF-8, short lines).
func textPart(kind, s string) (part, error) {
	var b bytes.Buffer

	qp := quotedprintable.NewWriter(&b)
	if _, err := qp.Write([]byte(s)); err != nil {
		return part{}, err
	}

	if err := qp.Close(); err != nil {
		return part{}, err
	}

	header := textproto.MIMEHeader{contentType: {kind + `; charset="utf-8"`}, transferEncoding: {"quoted-printable"}}

	return part{header: header, content: b.Bytes()}, nil
}

// multipartOf is parts together, as kind ("multipart/mixed"…).
func multipartOf(kind string, parts []part) part {
	var b bytes.Buffer

	w := multipart.NewWriter(&b)
	for _, p := range parts {
		// Writing to a buffer does not fail.
		pw, _ := w.CreatePart(p.header)
		_, _ = pw.Write(p.content)
	}

	_ = w.Close() // a bytes.Buffer never fails

	return part{header: textproto.MIMEHeader{contentType: {kind + `; boundary="` + w.Boundary() + `"`}}, content: b.Bytes()}
}

// fileParts are files in base64 lines of 76 characters, shown in the HTML
// ("inline") or attached ("attachment").
func fileParts(files []File, disposition string) []part {
	parts := make([]part, 0, len(files))

	for _, f := range files {
		name := mime.QEncoding.Encode("utf-8", oneLine(f.Name))
		header := textproto.MIMEHeader{
			contentType:           {f.Type + `; name="` + name + `"`},
			"Content-Disposition": {disposition + `; filename="` + name + `"`},
			transferEncoding:      {"base64"},
		}

		if f.ID != "" {
			header.Set("Content-ID", "<"+oneLine(f.ID)+">")
		}

		var b bytes.Buffer

		encoded := base64.StdEncoding.EncodeToString(f.Data)
		for len(encoded) > 0 {
			line := encoded[:min(76, len(encoded))]
			encoded = encoded[len(line):]

			b.WriteString(line + "\r\n")
		}

		parts = append(parts, part{header: header, content: b.Bytes()})
	}

	return parts
}

// oneLine keeps a header on its line: a line break in it would start
// another header.
func oneLine(s string) string {
	return strings.NewReplacer("\r", " ", "\n", " ").Replace(s)
}

// messageID is a unique id on the sender's domain.
func messageID(from string) (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}

	domain := from[strings.LastIndexByte(from, '@')+1:]

	return "<" + hex.EncodeToString(b) + "@" + domain + ">", nil
}

// Log "sends" by writing the message to a log: for development, without an
// SMTP server. Never in production: a mail may carry a secret link.
type Log struct {
	Log *slog.Logger
}

// Send logs m.
func (l Log) Send(_ context.Context, m Message) error {
	l.Log.Info("mail (logged, not sent)", "to", m.To, "subject", m.Subject, "text", m.Text, "files", len(m.Files))
	return nil
}
