# ADR 002: Reset-facing rule

## Decision

The owner selected reset rule 1 on 2026-12-03: performer 1 faces the leading direction; performers 2–9 face toward the head.

## Rationale

This matches the detailed Core Gameplay formation definition. Acceptance Test 1 now uses the same unambiguous rule.

## Consequences

With the fixed elevated camera south of the formation, the leading/head direction is world `-Z`. Player 1 is placed at `z = 0`; performers 2–9 are placed at successive positive `spanLengthMeters` positions and face `-Z` toward player 1.
