# Design system

The Halo design system artifact https://claude.ai/artifact/LmVyaCMWSoSiznWrdCkcay is the source of truth for how things look. When the app and the artifact disagree, the artifact is right.

## Read it

The artifact is private to the person who runs Halo and opens only with their login. They open the link while signed in, and an agent in their session reads it through its artifact tool. If you can't open it, stop and ask them: don't guess the design from the code. In an unattended run, where nobody can answer, go on and report the comparison with the design as not verified.

1. Read `project/README.md` first. It holds the direction, the tokens' meaning, the type, the icons and how they map onto shadcn-vue.
2. Read the guideline and preview of the component in hand: `project/components/<Component>/README.md` and `project/components/<Component>/preview.html`.
3. Take exact values from `project/tokens.json`.

## Change it

A visual change goes into the artifact first and then into code. So does anything that fails once built, such as a contrast that doesn't hold or a layout that breaks on a phone. Never let the code carry a look the artifact doesn't describe.

The tokens live in `layers/base/app/assets/css/tailwind.css`: the colours and shadows as CSS variables in the dark theme block (`:root, .dark`) and the light one (`.light`), mapped to Tailwind in `@theme inline`, with the `sheen` and `sheen-panel` utilities below. A token changed in `tokens.json` changes there in both themes.

Style components with Tailwind classes, and put shared CSS in a `.css` file. Put the `focus-ring` utility of `tailwind.css` on every control that takes focus, in place of `focus-visible:outline-*` classes that draw the ring again; only a different offset goes next to it, such as `focus-visible:-outline-offset-2`. The slider and the input group are the exceptions: each draws the ring around itself while the thumb or input inside has focus. The fonts are self-hosted in `layers/base/public/fonts/`; never load one from a third-party host (ADR-0004).
