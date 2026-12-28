# Dark Captures open a browser session

A light **Capture** uses Browser Run's `screenshot` Quick Action. That action has no option for the **Colour scheme**, so a dark **Capture** opens a Browser Run session with `@cloudflare/puppeteer` and calls `page.emulateMediaFeatures` with `prefers-color-scheme: dark` before `page.goto`. Both go through the same browser binding.

Light keeps the Quick Action because Workers Free allows one every 10 seconds, but only one new session every 20 seconds. It also needs no session to close.

A throwaway probe checked this on 2026-12-28, with `@cloudflare/puppeteer` 3.0.0 on Workers Free. Deployed, a page that follows the system setting was light without the call and dark with it, from its first script on.

## Considered Options

- Send `Emulation.setEmulatedMedia` over a raw DevTools session. It works too. Rejected: `emulateMediaFeatures` does the same without a second DevTools session.
- Take light **Captures** in a session as well, so there is one route. Rejected: light would get the tighter limit and gain nothing.
- Send the `Sec-CH-Prefers-Color-Scheme` header. Rejected: only the few sites that pick their theme on the server read it.
- Inject `color-scheme: dark` or a script. Rejected: neither changes how the site's media queries match.

## Consequences

- `launch` reports a limit as a plain `Error` with no status or code, so only its message tells it apart. The new-session limit reads `Unable to create new browser: code: 429: message: Rate limit exceeded`. Cloudflare documents the used-up day with the same `code: 429` and the message `Browser time limit exceeded for today`; the probe did not use up a day to see it. Match on `code: 429`, which covers both.
- A failed navigation puts the captured address in the error message (`net::ERR_CONNECTION_RESET at https://…`). Never log that error or its message, and never let it go uncaught (ADR-0004).
- The address did not appear in the Worker's live logs, in the session history or in local traces. Deployed traces were not read. Session recording stays off, because it keeps the pages it visits for 30 days.
- Pass the whole session, closing included, to `waitUntil`. In the probe a session closed after the person left with and without it, but Cloudflare only promises to go on after a disconnect with `waitUntil`, and for at most 30 seconds. The cap on a dark **Capture** must stay below that.
- `networkidle2` tolerates two open connections, so one slow image does not delay a **Capture**.
- In `pnpm dev`, dark works only if Puppeteer gets a wrapper that exposes the binding's `fetch` and nothing else. Given the binding itself, it fails with `The RPC receiver does not implement the method "acquire"`.
- The local Chrome follows the computer's own light or dark setting when no **Colour scheme** is set. On a computer in dark mode an unset **Colour scheme** already looks dark, so check light and dark on a preview deploy.
