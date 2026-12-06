# AGENTS.md

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for `skuzow/halo`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default triage vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Design

Read `docs/agents/design.md` before changing how anything looks, and when something visual fails once built. Read ADR-0004 in `docs/adr/` before adding a font, an image or script from another host, a cookie or a storage entry.

## shadcn-vue

Read `docs/agents/shadcn.md` before running the `shadcn-vue` CLI or changing a file in `layers/base/app/components/ui/`.
