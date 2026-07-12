'use strict';
// marketing-office monitor: event ingest + SSE + pixel-office UI. Zero dependencies.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const MAX_BODY = 64 * 1024;
const MAX_EVENTS = 200;
const MAX_MESSAGES = 50;
const UI = path.join(__dirname, 'public', 'index.html');
const FINANCE_UI = path.join(__dirname, 'public', 'finance.html');

function createApp({ webhookUrl } = {}) {
  const state = { agents: {}, events: [], messages: [], campaign: null };
  const sseClients = new Set();

  function broadcast(payload) {
    const line = `data: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) res.write(line);
  }

  function ingest(ev) {
    ev.ts = new Date().toISOString();
    state.events.push(ev);
    if (state.events.length > MAX_EVENTS) state.events.shift();
    if (ev.campaign) state.campaign = ev.campaign;
    const a = state.agents[ev.agent] || (state.agents[ev.agent] = {});
    a.updatedAt = ev.ts;
    if (ev.type === 'start') a.status = '작업 시작..';
    else if (ev.type === 'stop' || ev.type === 'done') a.status = ev.message || '작업 완료';
    else if (ev.message) a.status = ev.message;
    if (ev.type === 'message' && ev.to) {
      state.messages.push({ from: ev.agent, to: ev.to, text: ev.message || '', ts: ev.ts });
      if (state.messages.length > MAX_MESSAGES) state.messages.shift();
    }
    broadcast({ type: 'event', event: ev, agents: state.agents });
    if (webhookUrl) fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ev),
      signal: AbortSignal.timeout(3000),
    }).catch(() => {}); // ponytail: fire-and-forget, monitor must never fail on a dead webhook
  }

  function readBody(req, res, cb) {
    let body = '';
    let dead = false;
    req.on('data', (c) => {
      body += c;
      if (body.length > MAX_BODY) { dead = true; res.writeHead(413).end(); req.destroy(); }
    });
    req.on('end', () => { if (!dead) cb(body); });
  }

  const json = (res, code, obj) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(obj));

  return http.createServer((req, res) => {
    const url = req.url.split('?')[0];

    if (req.method === 'POST' && url === '/events') {
      return readBody(req, res, (body) => {
        let ev;
        try { ev = JSON.parse(body); } catch { return json(res, 400, { error: 'invalid JSON' }); }
        if (!ev || typeof ev !== 'object' || Array.isArray(ev) ||
            typeof ev.agent !== 'string' || !ev.agent || typeof ev.type !== 'string' || !ev.type) {
          return json(res, 400, { error: 'agent and type are required strings' });
        }
        ingest(ev);
        return json(res, 200, { ok: true });
      });
    }

    if (req.method === 'GET' && url === '/api/state') return json(res, 200, state);

    if (req.method === 'GET' && url === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify({ type: 'snapshot', ...state })}\n\n`);
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }

    if (req.method === 'POST' && url === '/api/reset') {
      state.agents = {}; state.events = []; state.messages = []; state.campaign = null;
      broadcast({ type: 'reset' });
      return json(res, 200, { ok: true });
    }

    if (req.method === 'GET' && (url === '/' || url === '/index.html')) {
      return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fs.readFileSync(UI));
    }

    if (req.method === 'GET' && url === '/finance') {
      return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fs.readFileSync(FINANCE_UI));
    }

    res.writeHead(404).end('not found');
  });
}

module.exports = { createApp };

if (require.main === module) {
  const port = Number(process.env.PORT) || 4517;
  const host = process.env.HOST || '127.0.0.1';
  createApp({ webhookUrl: process.env.WEBHOOK_URL }).listen(port, host, () =>
    console.log(`marketing-office monitor: http://${host}:${port}`));
}
