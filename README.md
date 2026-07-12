# marketing-office

Claude Code 플러그인 — 멀티 에이전트 마케팅 솔루션 + 픽셀 오피스 모니터링.

## 구성

| 에이전트 | 역할 |
|---|---|
| market-researcher (SCOUT) | 시장 조사, 대중 반응이 좋을 캠페인 방향 도출 |
| strategy-planner (PLAN) | 마케팅 전략 수립 |
| scenario-writer (STORY) | 채널별 구체적 실행 시나리오 |
| blog-writer (INK) | 블로그 포스트 작성 |
| threads-writer (VIBE) | 인스타/스레드 콘텐츠 작성 |
| youtube-producer (REEL) | 유튜브 영상 스크립트 + 스토리보드 |

에이전트 간 소통: `campaigns/<slug>/01-research.md` → `02-strategy.md` → `03-scenarios.md` → `04-blog.md` / `05-threads.md` / `06-youtube.md` 순으로 산출물을 읽고 씁니다.

## 설치 (Claude Code)

```bash
claude plugin marketplace add /Users/koscom/workspace/mark_agent
claude plugin install marketing-office
```

## 사용

```bash
# 1. 모니터 서버 실행 (별도 터미널)
npm start                       # http://localhost:4517 — 픽셀 오피스 UI

# 2. Claude Code에서 캠페인 실행
/marketing-office:campaign 여름 신제품 텀블러
```

에이전트 진행 상황이 실시간(SSE)으로 오피스 UI의 말풍선·메신저 피드에 표시됩니다.
Claude Code 훅(PreToolUse/PostToolUse/Stop)도 `hooks/emit-event.sh`를 통해 이벤트를 전송합니다.

## 환경 변수

| 변수 | 기본값 | 설명 |
|---|---|---|
| `PORT` / `HOST` | 4517 / 127.0.0.1 | 모니터 서버 바인딩 |
| `MARKETING_MONITOR_URL` | http://localhost:4517 | 에이전트/훅이 이벤트를 보낼 주소 |
| `WEBHOOK_URL` | (없음) | 설정 시 모든 이벤트를 외부 웹훅으로 전달 |

## 이벤트 API

```
POST /events      {agent, type: start|status|message|done|hook, message?, to?, campaign?}
GET  /api/state   현재 스냅샷
GET  /api/events  SSE 실시간 스트림
POST /api/reset   상태 초기화
```

## 테스트

```bash
npm test   # node --test, 의존성 없음
```
