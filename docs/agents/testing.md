# Testing

Tests sit next to their source, in root or inside a layer (`layers/<name>/`). The folder and file name pick the Vitest project in `vitest.config.ts`, and each glob covers root and every layer:

- `*.test.ts` in `shared/` or `app/` runs in `unit`: plain node.
- `eslint.config.test.ts` in root runs in `unit`: it lints fixture sources against the local ESLint rules (layer boundary, comments, Vue `<style>` blocks) and checks which files lint leaves out.
- `*.test.ts` in `.claude/workflows/` runs in `unit`: it runs a whole workflow script with stand-ins for what Claude Code provides (arguments, agents, parallel runs, progress messages). Test the status that comes back and which agents were asked, not a prompt's wording. Two things in a prompt may be asserted: a safety rule, and the data it carries, such as a failure or a commit.
- `*.nuxt.test.ts` in `app/` runs in `nuxt` (`@nuxt/test-utils`, happy-dom). Mock API calls with `registerEndpoint`. The Capture endpoint already has a mock in `app/testing/captureEndpoint.ts`. For a test that depends on the system's theme, call `detectSystemTheme` from `app/testing/systemTheme.ts` before the app starts, `startInLightSystem` before each test, and `switchSystemTheme` to change it. The tests load no stylesheet: for a test that reads what Tailwind classes compute to, call `injectUtilityStyles` from `app/testing/utilityStyles.ts` once the page is mounted. It knows Tailwind's own utilities and our `focus-ring`, not the other utilities of `tailwind.css`.
- `*.test.ts` in `server/` runs in `server`: the test is plain node and sends requests to Halo's server in Miniflare.

A test of the composed app lives in root: one that needs several layers, or the values root sets in `app.config`, like the root app test in `app/`. Every project aliases `#layers/<name>` the way Nuxt does, so layer code and its tests import other layers through that alias.

A page's test lives beside the component the page renders, not in `pages/`: Nuxt makes a route of every file in `pages/`, test files included.

## Server tests

The harness lives in root `server/testing/`. Layer tests import it from `~~/server/testing/`.

- `buildServer.ts` runs once before the tests. It builds every layer's `server/` folder with Nitro alone, without the pages, and uses the bindings in `wrangler.jsonc`, so a new binding reaches the tests without extra setup.
- `startServer.ts` starts that build with Wrangler's `createTestHarness`, which runs on Miniflare. It returns `post`, `postWithoutIp`, `postAndLeaveAfter`, `logs`, `clearLogs`, `close` and the stand-in `browser`. `startServer({ brokenBindings: ['NAME'] })` replaces those bindings with a Worker that has no methods, so every call to one throws. Start it in `beforeAll` and close it in `afterAll`.
- `leavingVisitor.ts` is the Worker behind `postAndLeaveAfter`, which drops its request after a set time. An open session keeps Miniflare working even without `waitUntil`, so a test of a person who leaves only proves something while the browser is still opening (`opensSlowly`).
- `browserStandIn.ts` is a Worker that replaces Cloudflare's browser binding, so the tests need neither Chrome nor the network. It opens sessions over the binding's `fetch`, as Browser Run does, and has no Quick Action. `browser.answerWith(…)` picks how its next sessions behave and forgets the earlier ones: one of these:
  - `opens`: the page opens and settles.
  - `opensSlowly`, `opensTooLate`: the session takes 2 or 27 seconds to open, the second one past the 25 seconds a **Capture** may take.
  - `rateLimited`, `usedUp`: Browser Run refuses a new session, for its rate or for the day's browser time.
  - `cannotConnect`: the session opens but refuses the connection.
  - `cannotOpen`, `neverSettles`: the page fails, or never goes quiet.
  - `cannotShoot`, `neverShoots`: the screenshot fails, or never comes.
  - `breaks`: the connection drops.
- `browser.sessions()` returns every session Halo opened: the options it asked for, each visit with its address and the **Colour scheme** and viewport set at that moment, each screenshot with its format and whether the page had settled, and whether Halo closed the session. Halo closes it after it answers, so wait for `closed` with `vi.waitFor`.
- `devToolsConversation.ts` answers the DevTools messages that `@cloudflare/puppeteer` sends in a session. Its answers copy a session recorded with the local Chrome of `pnpm dev`, and the rate limit copies what the probe of ADR-0008 saw. The used-up day copies Cloudflare's documentation, and the failed screenshot Chrome's own error. It refuses any other message, as Chrome does, so a new Puppeteer call may need a new answer: record it from a real session first.

Test a route by what it answers, what it asks of the browser and what it logs. Route, use case and adapters run for real: the browser is the only stand-in apart from `brokenBindings`, and the rate limit is Miniflare's own. It allows 4 Captures a minute per IP address, so give each test its own `cf-connecting-ip`. Also, use cases and adapters get no tests of their own.

`pnpm dev` takes real Captures, light and dark, with a local Chrome, which Miniflare downloads on the first one.

## Helpers

Test helpers live in the `testing/` folder of root `app/` or a layer's `app/`, and in root `server/testing/`. There is no `server/utils/` folder in root or in any layer, because Nitro would auto-import it (see ADR-0003 in `docs/adr/`): server code imports what it uses.
