'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFile } = require('node:child_process');

const ROOT = path.join(__dirname, '..');

const AGENTS = ['market-researcher', 'strategy-planner', 'scenario-writer', 'blog-writer', 'threads-writer', 'youtube-producer'];
const FINANCE_AGENTS = ['fundamental-analyst', 'technical-analyst', 'sentiment-analyst', 'bull-researcher', 'bear-researcher', 'risk-manager', 'portfolio-manager'];

function frontmatter(file) {
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/^---\n([\s\S]*?)\n---/);
  assert.ok(m, `${file} has frontmatter`);
  const fm = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { fm, body: src.slice(m[0].length) };
}

test('plugin manifest is valid', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin/plugin.json'), 'utf8'));
  assert.strictEqual(manifest.name, 'marketing-office');
  assert.ok(manifest.description);
  assert.ok(manifest.version);
});

test('all six marketing agents exist with valid frontmatter', () => {
  for (const name of AGENTS) {
    const { fm, body } = frontmatter(path.join(ROOT, 'agents', `${name}.md`));
    assert.strictEqual(fm.name, name);
    assert.ok(fm.description, `${name} has description`);
    assert.ok(body.includes('/events'), `${name} is instructed to emit status events`);
    assert.ok(/campaigns\//.test(body), `${name} reads/writes the campaign workspace`);
  }
});

test('all seven finance agents exist with valid frontmatter', () => {
  for (const name of FINANCE_AGENTS) {
    const { fm, body } = frontmatter(path.join(ROOT, 'agents', `${name}.md`));
    assert.strictEqual(fm.name, name);
    assert.ok(fm.description, `${name} has description`);
    assert.ok(body.includes('/events'), `${name} is instructed to emit status events`);
    assert.ok(/analyses\//.test(body), `${name} reads/writes the analysis workspace`);
  }
});

test('invest orchestrator command exists', () => {
  const { fm, body } = frontmatter(path.join(ROOT, 'commands', 'invest.md'));
  assert.ok(fm.description);
  for (const name of FINANCE_AGENTS) assert.ok(body.includes(name), `command references ${name}`);
});

test('campaign orchestrator command exists', () => {
  const { fm, body } = frontmatter(path.join(ROOT, 'commands', 'campaign.md'));
  assert.ok(fm.description);
  for (const name of AGENTS) assert.ok(body.includes(name), `command references ${name}`);
});

test('hooks config is valid and wired to emit-event.sh', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks/hooks.json'), 'utf8'));
  const events = Object.keys(cfg.hooks);
  assert.ok(events.length > 0);
  const valid = ['PreToolUse', 'PostToolUse', 'SubagentStart', 'SubagentStop', 'Stop', 'UserPromptSubmit', 'SessionStart', 'SessionEnd', 'Notification', 'PreCompact'];
  for (const ev of events) {
    assert.ok(valid.includes(ev), `${ev} is a real hook event`);
    for (const entry of cfg.hooks[ev]) {
      for (const h of entry.hooks) {
        assert.strictEqual(h.type, 'command');
        assert.ok(h.command.includes('emit-event.sh'));
      }
    }
  }
  const sh = path.join(ROOT, 'hooks/emit-event.sh');
  assert.ok(fs.statSync(sh).mode & 0o111, 'emit-event.sh is executable');
});

function runEmit(env, stdin) {
  return new Promise((resolve) => {
    const child = execFile(path.join(ROOT, 'hooks/emit-event.sh'), { env: { ...process.env, ...env } },
      (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr }));
    child.stdin.end(stdin);
  });
}

test('emit-event.sh posts transformed hook payload to the monitor', async () => {
  const received = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => { received.push({ url: req.url, body: JSON.parse(body) }); res.end('ok'); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const hookInput = JSON.stringify({
      hook_event_name: 'PostToolUse', tool_name: 'Task',
      tool_input: { subagent_type: 'blog-writer', prompt: 'write' },
    });
    const { code } = await runEmit({ MARKETING_MONITOR_URL: url }, hookInput);
    assert.strictEqual(code, 0);
    assert.strictEqual(received.length, 1);
    assert.strictEqual(received[0].url, '/events');
    assert.strictEqual(received[0].body.agent, 'blog-writer');
    assert.strictEqual(received[0].body.type, 'hook');
    assert.strictEqual(received[0].body.message, 'PostToolUse');
  } finally { server.close(); }
});

test('emit-event.sh exits 0 when the monitor is down (fire-and-forget)', async () => {
  const { code } = await runEmit({ MARKETING_MONITOR_URL: 'http://127.0.0.1:1' }, '{"hook_event_name":"Stop"}');
  assert.strictEqual(code, 0);
});

test('emit-event.sh exits 0 on garbage stdin', async () => {
  const { code } = await runEmit({ MARKETING_MONITOR_URL: 'http://127.0.0.1:1' }, 'not-json');
  assert.strictEqual(code, 0);
});
