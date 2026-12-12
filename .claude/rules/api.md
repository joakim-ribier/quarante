---
paths:
  - "server/**/*.go"
  - "ui/src/api/**"
---

# API

A route's security (session, rights, inputs, rate) is in `security.md`.

## Routes

- All under `/api/`, plural and in English: `GET /api/gifts`, `POST /api/gifts`, `PATCH /api/gifts/{id}`, `DELETE /api/gifts/{id}`. A `GET` never changes anything.
- `GET /api/health` answers `200` without a session, and with no detail about the server.
- JSON fields are in `snake_case`, dates in RFC 3339. An empty list is `[]`, never `null`.
- A list that can grow is limited or paginated by the server.
- A project that already has its own conventions keeps them: do not rename an existing route or field without asking.

## Long tasks

- Over 10 seconds (import, synchronization, export): the route starts the work and answers `202` right away. nginx cuts a response that sends nothing for 60 seconds.
- A `GET` route gives the state: running, done or failed (with its code), and the progress (`done`, `total`). The page asks for it every 2 seconds or so, and stops at the end.
- The work goes on if the page is closed. A second request while it runs does not start it twice: `409`.
- After the server restarts, an interrupted work is never shown as running: it resumes, or fails.

## Errors

- An error returns a stable `snake_case` code, and the values its translated sentence inserts, if any:
  ```json
  { "error": "name_too_long", "params": { "max": 40 } }
  ```
  No `message`: the technical detail goes to the logs, never in the response.
- The HTTP status follows the kind of error:
  - `400`: an input to correct, with its `params`;
  - `401`: no session, or an expired one;
  - `403`: a session, but not the right;
  - `404`: `not_found`;
  - `409`: an action impossible in the current state;
  - `429`: too many attempts or requests;
  - `500`: `server_error`, any unexpected error, always logged on the server (method, path, error) — nothing more is returned.
- Codes are declared in one place on the server (constants). A new code gets its sentence in `fr.json` and `en.json` right away (`translation.md`).

## Tests

- Each route has its `httptest` tests: the normal case, each error it returns (status and code), and the refusal without a session.
