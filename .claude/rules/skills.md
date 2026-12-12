---
paths:
  - "skills-lock.json"
  - ".claude/skills/**"
---

# Skills

To install in each project (`.claude/skills/`, sources in `skills-lock.json`) depending on its stack:

| Source | Skills | When |
|---|---|---|
| `samber/cc-skills-golang` | `golang-code-style`, `golang-error-handling`, `golang-lint`, `golang-modernize`, `golang-naming`, `golang-safety`, `golang-security`, `golang-testing`, `golang-documentation`, `golang-continuous-integration` | Go server |
| `antfu/skills` | `vite`, `vitest` | Vite front |
| `wshobson/agents` | `typescript-advanced-types` | TypeScript front |
| `anthropics/skills` | `frontend-design` | visual identity, showcase or landing page — not for tool screens |
| plugin `andrej-karpathy-skills@karpathy-skills` | `karpathy-guidelines` | all |
