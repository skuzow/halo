# shadcn-vue components

`layers/base/app/components/ui/` is our own code (ADR-0005). `components.json` points the CLI there, and `shadcn-nuxt` registers each component with the `Ui` prefix (`UiButton`). We restyle these files in place to match the design system in `docs/agents/design.md`. reka-ui provides their behaviour and updates through pnpm. A fix in the registry has to be ported by hand.

Never run `shadcn-vue add --overwrite` on an installed component: it erases the component's look. Never run `shadcn-vue init` either: it rewrites `tailwind.css` and adds a Google Fonts import, which breaks ADR-0004.

## Add a new component

Use `add` only for a component we don't have yet. The CLI changes more than the component, and tests only catch part of the damage, so an addition is finished when every step below is done.

1. Commit your work first, so the working tree is clean and `git status` shows only what the CLI changes. From the repo root, add the component. If the CLI asks to overwrite a file that is already installed, say no. If `git status` still shows an installed component changed, restore that file with `git restore`.

   ```sh
   pnpm dlx shadcn-vue@latest add <component>
   ```

2. Fix what the CLI changed outside `ui/`, then run `pnpm install`:
   - **`tailwind.css`**: undo every change. The tokens come from the design system only, and nothing may load from a third-party host.
   - **`package.json`**: undo any change to a dependency we already have. Keep a new dependency the component needs.
   - **`pnpm-workspace.yaml`**: the CLI's install can write a release under 24 hours old into `minimumReleaseAgeExclude`, so undo any change here.
3. Swap the component's icons for the `@lucide/vue` ones the design system names, at its sizes (16px in default controls, 14px at `sm`, 18px at `lg`), and restyle the component to match its guideline and preview.
4. Run `pnpm exec prettier --write layers/base/app/components/ui`.
5. Run `pnpm typecheck`, `pnpm lint`, `pnpm format` and `pnpm test`.
6. Check the component in a browser in both themes, because no test sees styling.
