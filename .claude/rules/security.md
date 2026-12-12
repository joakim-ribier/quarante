---
paths:
  - "server/**/*.go"
  - "ui/src/**"
  - "ui/index.html"
  - "deploy/**"
---

# Application security

- **API**: every route wants a session, except a list written in one place (health, login). A test checks that each other route answers `401` without a session. Rights are checked on the server, never in the page alone.
- **Inputs**: each value received is validated on the server (type, length, allowed values), and a request's size is limited (`http.MaxBytesReader`).
- **Injections**: never SQL, a command or a file path built by pasting a received value. In the page, never `dangerouslySetInnerHTML` nor `innerHTML` with data.
- **Uploaded files**: type checked from the content, size limited, name chosen by the server.
- **Sessions**: `HttpOnly`, `Secure` (over HTTPS), `SameSite` cookie; only a token's hash is kept. Limited in time, and logging out deletes the session on the server. A request that changes something checks the origin.
- **Login**: attempts limited per address; the same answer whether the account exists or not. A password is kept hashed with argon2id or bcrypt, never otherwise.
- **Rate**: limited too on every public or costly route (mail, uploaded file, paid service, heavy computation). Beyond it, `429`.
- **Visitor's address**: behind nginx, `RemoteAddr` is always `127.0.0.1`, and a limit would apply to everyone at once. Read it from `X-Real-IP`, only when the request comes from `127.0.0.1` or `::1`: otherwise the visitor writes it themselves.
- **Go server**: never `http.ListenAndServe`, which has no timeout. An `http.Server` with `ReadHeaderTimeout` and `IdleTimeout`, and a timeout on each call to another service.
- **nginx**: HTTPS only, a strict `Content-Security-Policy` (no script written in the page), the API listens on `127.0.0.1` only.
  - The CSP blocks everything that comes from another site: fonts, images and scripts are copied into the project, never loaded from elsewhere (Google Fonts, a CDN). With no other choice, allow that one site in `deploy/<app>.nginx`, with a comment that says why.
  - `make dev` does not go through nginx: after a change of the CSP or a new resource, check the browser's console on the deployed site.
- **Secrets**: never in the code, the logs, an address or a response.
- **Dependencies**: `govulncheck` and `npm audit` in CI.
- Before going live and at each new public route: review with the `golang-security` skill.
