#!/bin/sh
# Forward Claude Code hook events to the marketing-office monitor.
# Fire-and-forget: always exits 0 so the pipeline never blocks on the monitor.
URL="${MARKETING_MONITOR_URL:-http://localhost:4517}"

payload=$(node -e '
let d = "";
process.stdin.on("data", (c) => (d += c)).on("end", () => {
  let h = {};
  try { h = JSON.parse(d); } catch { process.exit(0); }
  const agent = (h.tool_input && h.tool_input.subagent_type) || h.agent_type || "claude";
  const out = { agent, type: "hook", message: h.hook_event_name || "event" };
  if (h.cwd) out.cwd = h.cwd;
  process.stdout.write(JSON.stringify(out));
});' 2>/dev/null)

if [ -n "$payload" ]; then
  curl -s -m 2 -X POST -H "Content-Type: application/json" -d "$payload" "$URL/events" >/dev/null 2>&1 || true
fi
exit 0
