# Requirements — marketing-office

## Intent Analysis
Build a **Claude Code plugin** that runs a multi-agent marketing pipeline, plus a **separate monitoring web service** that receives agent lifecycle events via webhook and renders them in a pixel-art "AI Agent Office" web UI (concept from user-provided reference HTML).

## Functional Requirements

### FR-1: Marketing agent roles (Claude Code subagents)
| Agent | Role |
|---|---|
| market-researcher | 시장 상황을 조사해 어떤 제품/캠페인 마케팅이 대중에게 가장 반응이 좋을지 도출 |
| strategy-planner | 리서치 결과를 받아 마케팅 전략 수립 |
| scenario-writer | 전략별 구체적 실행 시나리오 작성 |
| blog-writer | 시나리오 기반 블로그 포스트 작성 |
| threads-writer | 인스타/스레드 콘텐츠 작성 |
| youtube-producer | 유튜브 영상 기획안(스크립트/스토리보드) 작성 |

### FR-2: Inter-agent communication
Agents communicate through a shared campaign workspace directory (`campaigns/<slug>/`). Each agent writes its deliverable as markdown; downstream agents read upstream deliverables. An orchestrating slash command (`/marketing:campaign`) runs the pipeline: research → strategy → scenario → (blog, threads, youtube in parallel).

### FR-3: Event emission via hooks
Claude Code hooks (SubagentStart/SubagentStop/Stop) invoke `hooks/emit-event.sh`, which POSTs the hook JSON to the monitor server (`MARKETING_MONITOR_URL`, default `http://localhost:4517`). Agents additionally emit fine-grained status events by curl-ing `POST /events` directly (instructed in agent prompts). Emission is fire-and-forget: pipeline never blocks or fails if the monitor is down.

### FR-4: Monitor web service (separate server)
- `POST /events` — ingest event JSON `{agent, type, status?, message?, campaign?, to?}`; 400 on invalid JSON/missing fields.
- `GET /api/state` — current snapshot: per-agent status, recent messages, campaign info.
- `GET /api/events` — SSE stream pushing each new event live to the UI.
- `POST /api/reset` — clear state (used between campaigns/tests).
- Static Web UI served at `/`.
- Optional outbound webhook: if `WEBHOOK_URL` env var is set, every ingested event is forwarded (fire-and-forget) to that external URL.

### FR-5: Web UI — "AI Agent Marketing Office"
Pixel-art office in the style of the reference: header ticker panel (campaign status), team sections (인사이트 팀 / 전략 팀 / 콘텐츠 팀) with pixel characters, live status speech bubbles per agent, team share banner, and messenger feed at the bottom. Live-updates via SSE with polling fallback.

## Non-Functional Requirements
- **Tech stack**: Node.js ≥ 18 (available: v22), **zero runtime dependencies** (node:http, node:test). Single-file server.
- **Testing**: `node --test` suites written **before** implementation (user-directed TDD); all must pass.
- **Resilience**: monitor downtime must never break the marketing pipeline.
- **Security**: server binds 127.0.0.1 by default; JSON body size limit; input validation on /events. (Security Baseline extension: opted out — see audit.md.)

## Acceptance Criteria
1. `npm test` green (server API, SSE, webhook forward, plugin structure validation, emit-event.sh integration).
2. Server boots, serves UI, accepts events, streams them over SSE (verified end-to-end with curl).
3. Plugin is valid Claude Code plugin structure (plugin.json + 6 agents + 1 command + hooks config).
