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

## Layers

Read ADR-0001, ADR-0002 and ADR-0003 in `docs/adr/` before adding a file or an import. Code lives in a Nuxt layer on top of `base`, and root is the composition shell. Imports point from root down through the layers to `base`, and `pnpm lint` fails on an import against that direction. Auto-imported components and composables cross layers without an import, so check those by hand.

## Testing

Read `docs/agents/testing.md` before writing a test or test helper.

## Design

Read `docs/agents/design.md` before changing how anything looks, and when something visual fails once built. Read ADR-0004 in `docs/adr/` before adding a font, an image or script from another host, a cookie or a storage entry.

## shadcn-vue

Read `docs/agents/shadcn.md` before running the `shadcn-vue` CLI or changing a file in `layers/base/app/components/ui/`.
