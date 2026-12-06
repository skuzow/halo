# AGENTS.md

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for `skuzow/halo`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default triage vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Comments

Read ADR-0006 in `docs/adr/` before writing code. Comments are banned: move what a comment would say into a name, a test, an ADR or the glossary. Only tool directives with a ` -- reason` and comments that start with `why:` pass `pnpm lint`. Vue `<style>` blocks fail lint too; style with Tailwind classes or a `.css` file.
