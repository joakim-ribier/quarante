---
paths:
  - "ui/src/**"
  - "server/**/*.go"
---

# Translation (i18n)

- i18n is in place from the first commit, even with a single page: `ui/src/locales/fr.json` and `en.json`.
- No visible text hard-coded in a component: everything goes through a key.
- `fr.json` and `en.json` have exactly the same keys. A Vitest test checks it, and fails otherwise.
- The server translates nothing: it returns an error code and its values (`api.md`). The front shows `t("errors.<code>", params)`, falling back to `errors.server_error`. Each code has its key in both translation files.
- All logs are in English, server and front alike.
