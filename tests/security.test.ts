import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import { attach, windowLimit } from '../server/rooms.ts';
import { attachPublic } from '../server/public.ts';

const http = createServer();
const io = new Server(http);
attach(io);
const pub = attachPublic(io, { briefingMs: 60_000, perIp: 1 });
await new Promise<void>((r) => http.listen(0, r));
const url = `http://localhost:${(http.address() as { port: number }).port}`;
const sockets: Socket[] = [];
after(() => { sockets.forEach((s) => s.close()); pub.close(); io.close(); });
const client = () => { const s = connect(url, { transports: ['websocket'], forceNew: true }); sockets.push(s); return s; };

test('windowLimit: one under, at and over the limit, then a fresh window', async () => {
  const w = windowLimit(3, 50);
  w.hit('a'); w.hit('a');
  assert.equal(w.over('a'), false);
  w.hit('a');
  assert.equal(w.over('a'), true);
  assert.equal(w.over('b'), false, 'another address is not affected');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(w.over('a'), false);
});

test('names with control or bidi-override characters are refused', async () => {
  const s = client();
  assert.match((await s.emitWithAck('create', { name: 'Ana\u202Eevil' })).error, /malformed/);
  assert.match((await s.emitWithAck('create', { name: 'A\nB' })).error, /malformed/);
  assert.equal((await s.emitWithAck('create', { name: 'Zoë 🦊' })).ok, true);
});

test('public: one address cannot mint unlimited new hunters, but a known token still joins', async () => {
  const s = client();
  const tokens: string[] = [];
  for (let i = 0; i < 4; i++) {
    const r = await s.emitWithAck('public:join', { mode: 'classic', name: `H${i}` });
    assert.equal(r.ok, true);
    tokens.push(r.token);
  }
  assert.match((await s.emitWithAck('public:join', { mode: 'classic', name: 'H5' })).error, /Too many new hunters/);
  assert.equal((await s.emitWithAck('public:join', { mode: 'classic', name: 'H0', token: tokens[0] })).ok, true);
});

// Last: it leaves this address throttled for room joins.
test('rooms: wrong room codes are throttled per address, then even a real code is refused', async () => {
  const host = client();
  const made = await host.emitWithAck('create', { name: 'Host' });
  const pool = Array.from({ length: 8 }, client); // spread across sockets to stay under each one's message bucket
  const [a, b] = pool;
  const wrong = made.code === 'ZZZZ' ? 'ZZZY' : 'ZZZZ';
  for (let i = 0; i < 99; i++) assert.match((await pool[i % pool.length].emitWithAck('join', { code: wrong, name: 'Guess' })).error, /No room/);
  assert.equal((await b.emitWithAck('join', { code: made.code, name: 'Ok' })).ok, true, 'one under the limit still joins');
  assert.match((await a.emitWithAck('join', { code: wrong, name: 'Guess' })).error, /No room/);
  assert.match((await a.emitWithAck('join', { code: made.code, name: 'Late' })).error, /Too many wrong room codes/);
  // Seated players on the same network still reconnect: resume is never gated.
  assert.equal((await client().emitWithAck('resume', { code: made.code, token: made.token })).ok, true);
});
