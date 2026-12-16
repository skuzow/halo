# Bounded contexts are full-stack Nuxt layers

Each bounded context is a Nuxt layer under `layers/` that owns its own `app/`, `server/` and `shared/` code and its translations. Every context sits on `layers/base`, which holds the design system and the code all contexts share. The root project is only the composition shell: layout, pages that compose contexts, and app config. Today the layers are `base`, `capture`, the context that takes a **Capture** of a web address and owns the rules for which addresses Halo accepts, and `mockup`, the context that turns a **Source** into a **Mockup**; the next feature that needs its own context adds one. We chose full-stack layers so that everything about a context lives in one folder, and its dependencies show up at that folder's boundary.

## Considered Options

- Front-only layers, with the API in a separate `server/contexts/` tree. Rejected: every context would live in two places.
- One flat app with no layers. Rejected: nothing would show or enforce which parts of the code depend on which.

## Consequences

- Dependencies point one way: root, then the context layers from highest to lowest, then `base`. `LAYERS_LOWEST_FIRST` in `eslint/layer-boundaries.mjs` is the one ordered list of layers, so adding a context is a one-line change there.
- An ESLint `no-restricted-imports` rule stops a layer importing a higher layer through `#layers/<name>`. The same rule bans `@/` and `~/` inside layers, because those aliases resolve to the root app, not to the layer; it bans the other root aliases (`~~/`, `@@/`, `#shared`, `#server`) too.
- A second rule, `halo-layers/import-boundaries`, resolves each relative import against its file, so `../` paths that climb into root or into a higher layer fail too. It also applies the alias bans to dynamic `import()`, which `no-restricted-imports` doesn't check, but only when the specifier is static: a string literal or a template literal without `${}`. A specifier built at runtime passes lint, so code review has to check it.
- Test files inside a layer may still import root's test harness from `~~/server/testing/` or its relative path, as long as the path has no `..` segment that leads back out. That harness arrives with the first server feature.
- Auto-imported components and composables can still cross layers without an import, so code review has to catch those.
- Nitro runs server middleware in layer order: root first, then layers in reverse alphabetical order. No middleware may rely on running before middleware from another layer.
