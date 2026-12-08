# One canvas painter draws the stage and the Export

The editor's stage is a `<canvas>` drawn by the same function that draws an **Export** at full **Canvas** size. The stage passes its own pixel size, and the Export passes the **Canvas** size times its scale. The preview and the file match because they come from one drawing, not two that must be kept in step.

## Considered Options

- A DOM and CSS stage for the preview, and a separate canvas painter for the Export, as the prototype did. Rejected: every **Backdrop** **Style**, **Frame** and shadow would be written twice, and the two copies drift.
- A DOM and CSS stage, exported with an HTML-to-image library. Rejected: the file would match the preview only as far as the library copies CSS filters, gradients and fonts.

## Consequences

- happy-dom has no canvas, so `nuxt` tests can't check pixels. The layout maths (where the **Frame**, address bar and **Shot** sit) is a pure function with `unit` tests, and the painter only follows it.
- The address bar text uses a self-hosted font (ADR-0004), so the painter waits for that font before it draws. If the font fails to load, it draws with the sans-serif fallback.
