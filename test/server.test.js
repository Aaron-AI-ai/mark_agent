'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { createApp } = require('../server/server.js');

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
}

async function withServer(opts, fn) {
  const server = createApp(opts);
  const base = await listen(server);
  try { await fn(base); } finally { server.close(); }
}

const post = (base, path, body, headers = { 'Content-Type': 'application/json' }) =>
  fetch(base + path, { method: 'POST', body, headers });

test('POST /events stores event and updates agent state', async () => {
  await withServer({}, async (base) => {
    const res = await post(base, '/events', JSON.stringify({
      agent: 'market-researcher', type: 'status', message: '시장 트렌드 조사 중..', campaign: 'demo',
    }));
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(await res.json(), { ok: true });

    const state = await (await fetch(base + '/api/state')).json();
    assert.strictEqual(state.agents['market-researcher'].status, '시장 트렌드 조사 중..');
    assert.strictEqual(state.campaign, 'demo');
    assert.strictEqual(state.events.length, 1);
    assert.strictEqual(state.events[0].type, 'status');
    assert.ok(state.events[0].ts, 'event has timestamp');
  });
});

test('POST /events validates input', async () => {
  await withServer({}, async (base) => {
    assert.strictEqual((await post(base, '/events', 'not json')).status, 400);
    assert.strictEqual((await post(base, '/events', JSON.stringify({ type: 'status' }))).status, 400); // missing agent
    assert.strictEqual((await post(base, '/events', JSON.stringify({ agent: 'x' }))).status, 400); // missing type
    assert.strictEqual((await post(base, '/events', JSON.stringify([1, 2]))).status, 400); // not an object
    assert.strictEqual((await post(base, '/events', 'x'.repeat(70000))).status, 413); // body too large
  });
});

test('message events land in the messenger feed', async () => {
  await withServer({}, async (base) => {
    await post(base, '/events', JSON.stringify({
      agent: 'strategy-planner', type: 'message', to: 'scenario-writer', message: '전략 3안 전달합니다',
    }));
    const state = await (await fetch(base + '/api/state')).json();
    assert.strictEqual(state.messages.length, 1);
    assert.deepStrictEqual(
      { from: state.messages[0].from, to: state.messages[0].to, text: state.messages[0].text },
      { from: 'strategy-planner', to: 'scenario-writer', text: '전략 3안 전달합니다' },
    );
  });
});

test('GET /api/events streams new events over SSE', async () => {
  await withServer({}, async (base) => {
    const res = await fetch(base + '/api/events');
    assert.strictEqual(res.headers.get('content-type'), 'text/event-stream');
    const reader = res.body.getReader();
    const decoder = new TextDecoder();

    let buf = '';
    const readUntil = async (pred) => {
      while (!pred(buf)) buf += decoder.decode((await reader.read()).value, { stream: true });
    };
    await readUntil((b) => b.includes('snapshot')); // initial snapshot
    await post(base, '/events', JSON.stringify({ agent: 'blog-writer', type: 'status', message: '초안 작성 중..' }));
    await readUntil((b) => b.includes('초안 작성 중..'));
    reader.cancel();
  });
});

test('forwards events to WEBHOOK_URL when configured', async () => {
  const received = [];
  const hookReceiver = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => { received.push(JSON.parse(body)); res.end('ok'); });
  });
  const hookBase = await listen(hookReceiver);
  try {
    await withServer({ webhookUrl: hookBase + '/hook' }, async (base) => {
      await post(base, '/events', JSON.stringify({ agent: 'youtube-producer', type: 'start' }));
      for (let i = 0; i < 50 && received.length === 0; i++) await new Promise((r) => setTimeout(r, 20));
      assert.strictEqual(received.length, 1);
      assert.strictEqual(received[0].agent, 'youtube-producer');
    });
  } finally { hookReceiver.close(); }
});

test('monitor survives a dead webhook target', async () => {
  await withServer({ webhookUrl: 'http://127.0.0.1:1/hook' }, async (base) => {
    const res = await post(base, '/events', JSON.stringify({ agent: 'x', type: 'start' }));
    assert.strictEqual(res.status, 200);
  });
});

test('serves the web UI and resets state', async () => {
  await withServer({}, async (base) => {
    const html = await (await fetch(base + '/')).text();
    assert.ok(html.includes('MARKETING AGENT OFFICE'), 'UI title present');
    assert.ok(html.includes('/api/events'), 'UI subscribes to SSE');

    await post(base, '/events', JSON.stringify({ agent: 'x', type: 'start' }));
    assert.strictEqual((await fetch(base + '/api/reset', { method: 'POST' })).status, 200);
    const state = await (await fetch(base + '/api/state')).json();
    assert.strictEqual(state.events.length, 0);
    assert.deepStrictEqual(state.agents, {});
  });
});

test('serves the finance trading-floor UI at /finance', async () => {
  await withServer({}, async (base) => {
    const html = await (await fetch(base + '/finance')).text();
    assert.ok(html.includes('AGENT TRADING FLOOR'), 'finance UI title present');
    assert.ok(html.includes('/api/events'), 'finance UI subscribes to SSE');
  });
});

test('unknown routes get 404', async () => {
  await withServer({}, async (base) => {
    assert.strictEqual((await fetch(base + '/nope')).status, 404);
  });
});
