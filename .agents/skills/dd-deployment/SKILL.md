---
name: dd-deployment
description: Configure local/CI deployment, Cloudflare static assets and room hosting, cost and security checks.
---

# dd-deployment

Read current official Cloudflare docs and installed cloudflare skill if available.

New projects use cf CLI; existing Wrangler projects preserve it, no unrequested migration.

Static asset hosting first; configure SPA fallback without intercepting WebSocket/API routes.

Use SQLite Durable Objects for room candidate, benchmark continuous CPU, active duration and request quotas with 10 clients and full solver; free static hosting does not imply free multiplayer.

If runtime/WASM/tick budget fails use portable Node adapter on suitable host; do not silently weaken mechanics.

D1 for optional cross-room records, R2 only for large assets; no per-frame DB writes.

CI install from lockfile, lint/typecheck/tests/build and preview smoke tests; deployment requires owner approval.

Document local env, secret names only, HTTPS/WSS, origin/auth checks, limits, staging isolation, rollback and cost caps where supported.

No paid resources, domain modifications or live deploy without approval.

Official docs: https://developers.cloudflare.com/workers/static-assets/ ; https://developers.cloudflare.com/durable-objects/ ; https://developers.cloudflare.com/workers/platform/limits/ .
