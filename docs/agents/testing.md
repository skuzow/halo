# Testing

Tests sit next to their source, in root or inside a layer (`layers/<name>/`). The folder and file name pick the Vitest project in `vitest.config.ts`, and each glob covers root and every layer:

- `*.test.ts` in `shared/` or `app/` runs in `unit`: plain node.
- `eslint.config.test.ts` in root runs in `unit`: it lints fixture sources against the local ESLint rules (layer boundary, comments, Vue `<style>` blocks).
- `*.nuxt.test.ts` in `app/` runs in `nuxt` (`@nuxt/test-utils`, happy-dom). Mock API calls with `registerEndpoint`.

A test of the composed app lives in root: one that needs several layers, or the values root sets in `app.config`, like the root app test in `app/`. Both projects alias `#layers/<name>` the way Nuxt does, so layer code and its tests import other layers through that alias.

A page's test lives beside the component the page renders, not in `pages/`: Nuxt makes a route of every file in `pages/`, test files included.

## Server tests

There is no `server` project yet. It comes with the first server feature (Capture), together with its Miniflare harness in root `server/testing/`. Until then, don't write tests under `server/`: no project picks them up.

## Helpers

Test helpers live in the `testing/` folder of root `app/` or a layer's `app/`, and later in root `server/testing/`. There is no `server/utils/` folder in root or in any layer, because Nitro would auto-import it (see the explicit-imports ADR in `docs/adr/`): server code imports what it uses.
