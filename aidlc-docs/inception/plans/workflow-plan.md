# Workflow Plan — marketing-office

## Stage decisions
| Stage | Decision | Rationale |
|---|---|---|
| Reverse Engineering | Skip | Greenfield |
| Requirements Analysis | Done (standard) | requirements.md |
| User Stories | Skip | Single delegating stakeholder; roles/AC already in requirements |
| Application Design | Fold into this plan | 2 simple components, boundaries below |
| Units Generation | 2 units | monitor, plugin |
| Per-unit design stages | Skip | No complex business logic, no cloud infra; stack fixed (Node 22, zero deps) |
| Code Generation | TDD, per unit | Tests first per user directive |
| Build and Test | Always | node --test + live end-to-end check |

## Component / directory design

```text
mark_agent/                        (workspace root = plugin root)
├── .claude-plugin/plugin.json     Plugin manifest
├── commands/campaign.md           /marketing:campaign orchestrator command
├── agents/*.md                    6 subagents (market-researcher, strategy-planner,
│                                  scenario-writer, blog-writer, threads-writer, youtube-producer)
├── hooks/hooks.json               SubagentStart/SubagentStop/Stop -> emit-event.sh
├── hooks/emit-event.sh            stdin hook JSON -> POST $MARKETING_MONITOR_URL/events
├── server/server.js               Monitor: /events, /api/state, /api/events (SSE),
│                                  /api/reset, static UI, WEBHOOK_URL forward
├── server/public/index.html      Pixel-art AI Agent Marketing Office UI
├── test/server.test.js            API/SSE/webhook tests
├── test/plugin.test.js            Plugin structure + emit-event.sh integration tests
└── package.json                   scripts: test, start (no dependencies)
```

## Unit execution order
1. **monitor** — test/server.test.js → server/server.js → public/index.html
2. **plugin** — test/plugin.test.js → plugin.json, agents, command, hooks

## Event flow

```text
Claude Code session
  ├─ /marketing:campaign "<product>"
  ├─ Task(market-researcher) ─▶ campaigns/<slug>/01-research.md
  ├─ Task(strategy-planner)  ─▶ campaigns/<slug>/02-strategy.md
  ├─ Task(scenario-writer)   ─▶ campaigns/<slug>/03-scenarios.md
  └─ Task(blog|threads|youtube) ─▶ campaigns/<slug>/04..06-*.md
        │ hooks + in-agent curl (fire-and-forget)
        ▼
  monitor server (127.0.0.1:4517)
        ├─ SSE ─▶ Web UI (pixel office)
        └─ POST ─▶ $WEBHOOK_URL (optional external)
```
