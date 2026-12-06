# Hexagonal folders without ports

Inside each context's `server/`, route files and middleware act as the controllers. `application/` holds the use cases, and `infrastructure/` holds the adapters, such as the browser that takes a **Capture**. Domain rules live in the layer's `shared/domain/`, so the front can reuse them. Use cases receive the concrete adapters through their constructor, so there are no port interfaces and no in-memory adapters. Every port would have exactly one production adapter, and server tests run against the real adapter in a local Workers runtime (Miniflare). Interfaces and fakes would add files and a second copy of the adapter's behaviour without catching anything new.

Add a port when a second real adapter appears, not before.

## Consequences

- Cloudflare bindings come from the request, so each context builds its use cases and their adapters per request (for example `useCaptureService(event)`) rather than once at startup.
