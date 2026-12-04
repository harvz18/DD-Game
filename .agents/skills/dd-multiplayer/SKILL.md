---
name: dd-multiplayer
description: Implement authoritative multiplayer rooms, WebSockets, prediction, reconnection and AI slot fill.
---

# dd-multiplayer

Use one authoritative simulation per room, shared headless engine; nine dragon slots plus optional pearl, atomic claim/release, private room codes and expiring signed sessions.

Inputs are normalized intents, sequence, tick and actions, never client transforms.

Validate finite values, ranges, size/rate and ownership; reject stale/replayed inputs.

Start portable Node adapter locally; Cloudflare Durable Object adapter after benchmark.

Simulation target 120Hz; suggested transport 20–30Hz snapshots and batched 20–30Hz input, benchmark/tune rather than promise.

Predict local valid input immediately, reconcile acknowledged sequence with bounded replay, interpolate other performers and fabric; never allow client authoritative collision bypass.

Handle simultaneous active grips on the server; AI emits same input frames, respects physics, stops on slot takeover.

Implement room lifecycle, ready state, reconnect timeout, idle shutdown, stale input neutralization (retain stick pose), version mismatch rejection, heartbeat and backpressure.

Persist metadata/checkpoints only as required, no per-tick DB writes.

Hibernation is for idle rooms, not free continuous simulation.

Test 9+1 clients, loss/jitter/reconnect, duplicate slot claims, malformed inputs, opposing pulls and server budget.

Do not claim network or free-tier readiness without measurements.
