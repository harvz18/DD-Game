# ADR 001: Workspace and authority boundaries

## Decision

Use npm workspaces for `apps/web`, `apps/server`, `packages/config`, `packages/simulation`, and `packages/protocol`.

The shared simulation remains headless and is the future local and server mechanics authority. React/Zustand stay in the web application and only manage UI state. Client messages are future validated intents, not transforms. No database, Cloudflare service, native wrapper, or Rapier runtime is selected in Phase 1.

## Consequences

This makes simulation replay, server authority, and rendering replacement testable. It also means browser-specific features and graphics are intentionally unavailable to the simulation package.

