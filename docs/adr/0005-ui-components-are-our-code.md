# The `ui/` components are our code

`layers/base/app/components/ui/` holds components that start as source copied from the shadcn-vue registry. The Halo design system restyles nearly every component it uses (bevels instead of borders, gradient buttons, wells for fields and tracks), so a reinstall would erase Halo's look, and restoring it would mean applying the design again by hand. These files are therefore our own code: we restyle them in place, reka-ui still provides their behaviour and updates through pnpm, and the registry is only a starting point for a component we don't have yet.

## Considered Options

- Reinstall components from the registry when it changes, and keep a list of hand edits to reapply. Rejected: the list would describe nearly every file, so a reinstall would rarely be worth doing.
- Leave the registry's files as they ship and put the look in a stylesheet that targets their `data-slot` attributes, the way the design system's `bundle.css` does. Rejected: that stylesheet has to beat the registry's own Tailwind classes, so it would lean on `!important`, and classes passed at call sites would lose to it.

## Consequences

- Never run `shadcn-vue add --overwrite` on an installed component. Use `add` only for a new component, then swap its icons and restyle it to the design system.
- SonarCloud excludes `ui/` from analysis, as skuz.link does. The files are not generated: they derive from the registry and are restyled by hand, so most of what Sonar would flag there is the registry's code, not ours.
- Fixes in the registry no longer arrive through a reinstall, so they have to be ported by hand. Fixes in reka-ui still arrive through pnpm.
