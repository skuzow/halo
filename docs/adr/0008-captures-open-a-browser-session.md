# Captures open a browser session

Every **Capture**, light or dark, opens its own Browser Run session with `@cloudflare/puppeteer`. It calls `page.emulateMediaFeatures` with the `prefers-color-scheme` of its **Colour scheme** before `page.goto`, and closes the session afterwards.

**Captures** used Browser Run's `screenshot` Quick Action before. It has no option for the **Colour scheme**, and Cloudflare's dashboard lists the address of every Quick Action under **Browser Run** > **Runs**. That breaks the Privacy policy's promise that the address is not kept (ADR-0004). The same list shows no address for a session.

A throwaway probe checked this on 2026-12-28, with `@cloudflare/puppeteer` 3.0.0 on Workers Free. Deployed, a page that follows the system setting was light without the call and dark with it, from its first script on.

## Considered Options

- Keep the Quick Action for light and open a session only for dark. Rejected: light **Captures** would go on leaving their address in the Cloudflare account, and there would be two routes to keep in step.
- Keep the Quick Action and change the Privacy policy. Rejected: it would promise less, only to keep a better limit.
- Send `Emulation.setEmulatedMedia` over a raw DevTools session. It works too. Rejected: `emulateMediaFeatures` does the same without a second DevTools session.
- Send the `Sec-CH-Prefers-Color-Scheme` header. Rejected: only the few sites that pick their theme on the server read it.
- Inject `color-scheme: dark` or a script. Rejected: neither changes how the site's media queries match.

## Consequences

- Workers Free allows one new session every 20 seconds, where it allowed one Quick Action every 10. A retry before 20 seconds have passed fails again.
- Always set the **Colour scheme**, light included. Without it, the local Chrome in `pnpm dev` follows the computer's own setting.
- `acquire` reports a limit as a plain `Error` with no status or code, so only its message tells it apart. The new-session limit reads `Unable to create new browser: code: 429: message: Rate limit exceeded`. Cloudflare documents the used-up day with the same `code: 429` and the message `Browser time limit exceeded for today`; the probe did not use up a day to see it. Match on `code: 429`, which covers both.
- A failed navigation puts the captured address in the error message (`net::ERR_CONNECTION_RESET at https://…`). Never log that error or its message, and never let it go uncaught (ADR-0004).
- The address of a session did not appear in the Worker's logs or traces either. Session recording stays off, because it keeps the pages it visits for 30 days.
- Pass the whole session, closing included, to `waitUntil`. In the probe a session closed after the person left with and without it, but Cloudflare only promises to go on after a disconnect with `waitUntil`, and for at most 30 seconds. The cap on a **Capture** must stay below that.
- Close a session by its id, with `DELETE /v1/devtools/browser/<id>` on the binding's `fetch`, not with `browser.close()`. That one goes over the DevTools connection, so it cannot close a session whose connection failed, dropped or hangs. The id is known as soon as `acquire` answers, which is why a **Capture** calls `acquire` and `connect` instead of `launch`. Cloudflare's Agents SDK closes sessions this way too, and in `pnpm dev` it ends the local Chrome. The probe used `browser.close()`, so check this one on a preview deploy.
- A **Capture** gets 25 seconds, from asking for the session to the screenshot. A session that opens after that is closed without visiting the page.
- `networkidle2` tolerates two open connections, so one slow image does not delay a **Capture**.
- In `pnpm dev`, Puppeteer needs a wrapper that exposes the binding's `fetch` and nothing else. Given the binding itself, it fails with `The RPC receiver does not implement the method "acquire"`.
