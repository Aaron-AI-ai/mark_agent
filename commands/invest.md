---
description: 멀티 에이전트 금융 투자 분석 파이프라인 실행 (애널리스트 3인 병렬 → Bull/Bear 토론 → 리스크 평가 → 최종 판단)
argument-hint: <종목명 또는 티커>
---

분석 대상: $ARGUMENTS

멀티 에이전트 투자 분석 파이프라인을 실행하세요. (구조 근거: TradingAgents arXiv:2412.20138, FinCon arXiv:2407.06567)

## 준비
1. 대상이 비어 있으면 사용자에게 종목명/티커를 물어보고 중단하세요.
2. 대상으로 영문 소문자-하이픈 형식의 `<analysis-slug>`를 만들고 `analyses/<analysis-slug>/` 디렉토리를 생성하세요.
3. 모니터가 안 떠 있으면 안내만 하고 계속 진행하세요 (트레이딩 플로어 UI: http://localhost:4517/finance).
4. 파이프라인 시작 이벤트를 보고하세요:
   ```bash
   curl -s -m 2 -X POST -H 'Content-Type: application/json' \
     -d '{"agent":"claude","type":"start","message":"투자 분석 파이프라인 시작","campaign":"<analysis-slug>"}' \
     "${MARKETING_MONITOR_URL:-http://localhost:4517}/events" >/dev/null 2>&1 || true
   ```

## 파이프라인 (각 단계는 Task 도구로 해당 서브에이전트 호출)
1. **애널리스트 (병렬)** — **fundamental-analyst**, **technical-analyst**, **sentiment-analyst** 세 개의 Task를 한 번에 병렬 호출. 산출: `01-fundamental.md`, `02-technical.md`, `03-sentiment.md`
2. **토론 (병렬)** — 애널리스트 완료 후 **bull-researcher**, **bear-researcher** 두 개의 Task를 병렬 호출. 산출: `04-bull.md`, `05-bear.md`
3. **risk-manager** — 토론 완료 후 호출. 산출: `06-risk.md`
4. **portfolio-manager** — 리스크 평가 완료 후 호출. 산출: `07-decision.md` (최종 의견: 매수/보유/관망/매도)
5. 각 에이전트 프롬프트에는 반드시 `<analysis-slug>`와 분석 대상을 포함하세요.

## 마무리
1. 7개 산출물이 모두 존재하는지 확인하고, 누락 시 해당 에이전트를 재호출하세요.
2. 완료 이벤트를 보고하세요 (위 curl에서 type을 "done", message를 "투자 분석 파이프라인 완료"로).
3. 사용자에게 요약을 제시하세요: 단계별 결론 표 + 최종 의견 + 리스크 등급 + 산출물 파일 목록.
4. 반드시 고지하세요: 본 결과는 AI 분석 자료이며 투자 권유가 아닙니다.
