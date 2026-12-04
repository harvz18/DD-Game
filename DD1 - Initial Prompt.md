# PHASE 12 — PRODUCTION DEPLOYMENT AND FREE-TIER INFRASTRUCTURE

Prepare the complete game for production deployment.

## HOSTING STRATEGY

Prefer Cloudflare Workers Static Assets for the web frontend and Cloudflare Workers with Durable Objects for private multiplayer rooms, provided current verified limits support the implementation.

Use the existing Cloudflare configuration and CLI conventions if present.

For a new project, follow current official Cloudflare CLI and deployment guidance.

Inspect available Cloudflare and GitHub integrations when relevant.

## COST CONTROL

Verify current free-tier limits for:

- Worker requests.
- Durable Object requests.
- Execution duration.
- CPU usage.
- WebSocket connections and messages.
- Storage.
- Static asset delivery.

Estimate actual resource consumption using measured gameplay traffic.

Do not claim unlimited free multiplayer.

Implement configurable room limits, idle-room cleanup, session expiration, and reasonable abuse protection.

If the intended multiplayer workload cannot operate reliably within the free tier, provide a documented alternative without silently enabling paid infrastructure.

## PRODUCTION SECURITY

Implement:

- HTTPS and secure WebSockets.
- Origin validation.
- Runtime message validation.
- Secure session tokens.
- Room access controls.
- Rate limiting.
- Environment variable validation.
- Secret management.
- Appropriate security headers.

Do not expose development debugging tools to unauthorized production users.

## PWA

Implement:

- Web app manifest.
- Application icons.
- Installable experience where supported.
- Offline application shell.
- Versioned asset caching.
- Safe service worker updates.

Local practice may work offline after required assets are cached.

Online multiplayer must clearly indicate that an internet connection is required.

## CI/CD

Create GitHub Actions workflows for:

- Dependency installation.
- Linting.
- Type checking.
- Automated testing.
- Production builds.

Prepare deployment configuration without deploying automatically unless authorized.

## DOCUMENTATION

Provide complete instructions for:

- Local development.
- Local multiplayer testing.
- Production configuration.
- Deployment.
- Updating the game.
- Troubleshooting.
- Monitoring free-tier usage.
- Rolling back releases.

## FINAL ACCEPTANCE

- The production build succeeds.
- The frontend and multiplayer server are deployment-ready.
- No secrets are committed.
- All critical gameplay requirements remain implemented.
- Self-crossing and spiral wave mechanics work through manual controls.
- Mobile control layouts remain customizable.
- Known limitations are documented.
- Hosting costs and limits are verified before production activation.

Do not declare the game complete while critical requirements remain unresolved.

Provide a final implementation summary, actual test results, deployment instructions, and remaining limitations.

Stop and request authorization before creating production resources or enabling deployment.