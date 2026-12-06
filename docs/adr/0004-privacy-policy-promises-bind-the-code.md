# The Privacy policy's promises bind the code

The Privacy policy tells people exactly what Halo loads and stores in their browser, so the code must not drift from it. Two of its promises depend on code:

- Pages load nothing from third-party hosts, so a person's IP address reaches only Halo's own host. The three fonts (Bricolage Grotesque, Instrument Sans and JetBrains Mono) are self-hosted as woff2 files in the `base` layer's `public/fonts/`, and nothing loads from Google Fonts or any other CDN.
- The browser holds only what the policy lists: the `i18n_redirected` language cookie and the `nuxt-color-mode` localStorage entry.

We keep little and state exactly what we keep, because every piece of data needs a stated purpose, legal basis and retention period, in both languages.

The prototype's draft policy ("no cookies", a `halo-theme` and a `halo-locale` entry) is superseded by this decision. It gets rewritten to match when the legal pages ship.

## Considered Options

- Load the fonts from Google Fonts, as the design system's own previews do. Rejected: every page view would send the visitor's IP address to Google.
- Store the language and theme under Halo's own keys (`halo-locale`, `halo-theme`), as the prototype did. Rejected: `@nuxtjs/i18n` and `@nuxtjs/color-mode` already keep these under their default names, and renaming them buys nothing but configuration.
- Keep no language cookie, so the policy can say "no cookies". Rejected: without it, a visitor who picks Spanish is redirected back to their browser's language on the next visit.

## Consequences

- A new host, font, image or script from a CDN, an embed, a new cookie or storage entry, or analytics needs the Privacy policy updated in both languages first. Anything that is not exempt from consent also needs a consent banner.
- The shadcn-vue CLI's `init` adds a Google Fonts import to the stylesheet, so it is never run (`docs/agents/shadcn.md`).
