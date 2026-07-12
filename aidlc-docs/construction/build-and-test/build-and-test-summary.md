# Build and Test — Summary

**Result**: ALL GREEN (2026-07-12)

## Build instructions
No build step. Zero-dependency Node.js (≥18). Run server: `npm start` (http://127.0.0.1:4517).

## Unit/API tests
`npm test` (node --test) — 15 tests, 0 fail:
- `test/server.test.js` (8): event ingest + agent state, input validation (400/413), messenger feed, SSE stream, webhook forwarding, dead-webhook resilience, UI serving + reset, 404.
- `test/plugin.test.js` (7): plugin manifest, 6 agent frontmatter + event/workspace contracts, orchestrator command, hooks.json wiring, emit-event.sh happy path / dead monitor / garbage stdin.

## Integration test (live, executed)
Server booted; simulated campaign event sequence POSTed; verified:
- `/api/state`: campaign=summer-tumbler, 6 events, 5 agents with correct statuses, 1 message in feed.
- `hooks/emit-event.sh` against live server: transformed hook JSON delivered (agent=youtube-producer, type=hook).
- SSE: 7 data frames received (snapshot + 6 events) with live status text.
- UI HTML served with SSE subscription.
- Browser visual check of pixel-office UI (see audit.md).

## Performance tests
N/A — local single-user dev tool; in-memory state capped (200 events / 50 messages).

## Full pipeline test with real Claude agents
Requires an interactive Claude Code session (plugin installed). Steps: `npm start`, then `/marketing-office:campaign <topic>`, watch http://localhost:4517. Not runnable inside this automated session; all deterministic layers beneath it are covered above.
