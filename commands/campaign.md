---
description: 멀티 에이전트 마케팅 캠페인 파이프라인 실행 (리서치 → 전략 → 시나리오 → 콘텐츠 제작)
argument-hint: <제품 또는 캠페인 주제>
---

주제: $ARGUMENTS

멀티 에이전트 마케팅 캠페인 파이프라인을 실행하세요.

## 준비
1. 주제가 비어 있으면 사용자에게 제품/캠페인 주제를 물어보고 중단하세요.
2. 주제로 영문 소문자-하이픈 형식의 `<campaign-slug>`를 만들고 `campaigns/<campaign-slug>/` 디렉토리를 생성하세요.
3. 모니터 서버가 안 떠 있으면 안내만 하고 계속 진행하세요 (선택: `npm start`로 http://localhost:4517 실행).
4. 파이프라인 시작 이벤트를 보고하세요:
   ```bash
   curl -s -m 2 -X POST -H 'Content-Type: application/json' \
     -d '{"agent":"claude","type":"start","message":"캠페인 파이프라인 시작","campaign":"<campaign-slug>"}' \
     "${MARKETING_MONITOR_URL:-http://localhost:4517}/events" >/dev/null 2>&1 || true
   ```

## 파이프라인 (각 단계는 Task 도구로 해당 서브에이전트 호출)
1. **market-researcher** — 주제와 `<campaign-slug>`를 전달. 산출: `campaigns/<campaign-slug>/01-research.md`
2. **strategy-planner** — 리서치 완료 후 호출. 산출: `02-strategy.md`
3. **scenario-writer** — 전략 완료 후 호출. 산출: `03-scenarios.md`
4. **콘텐츠 제작 (병렬)** — 시나리오 완료 후 **blog-writer**, **threads-writer**, **youtube-producer** 세 개의 Task를 한 번에 병렬 호출. 산출: `04-blog.md`, `05-threads.md`, `06-youtube.md`
5. 각 에이전트 프롬프트에는 반드시 `<campaign-slug>`와 주제를 포함하세요.

## 마무리
1. 6개 산출물이 모두 존재하는지 확인하고, 누락 시 해당 에이전트를 재호출하세요.
2. 완료 이벤트를 보고하세요 (위 curl에서 type을 "done", message를 "캠페인 파이프라인 완료"로).
3. 사용자에게 캠페인 요약을 제시하세요: 추천 캠페인 방향, 전략 핵심, 산출물 파일 목록.
