import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import { attachPublic } from '../server/public.ts';
import { clubRoutes } from '../server/club.ts';
import { createClubSso } from '../server/club-sso.js';

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const CLUB = 'http://club.test';
let routes: ReturnType<typeof clubRoutes> = async () => false;
const http = createServer(async (req, res) => { if (!(await routes(req, res))) res.writeHead(404).end(); });
const io = new Server(http);
const pub = attachPublic(io, { briefingMs: 60_000 });
await new Promise<void>((r) => http.listen(0, r));
const url = `http://localhost:${(http.address() as { port: number }).port}`;
const sso = createClubSso({ client: 'hunch', publicUrl: url, clubUrl: CLUB, fetchKeys: async () => ({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }) });
routes = clubRoutes(sso, pub.clubTicket);
const s = connect(url, { transports: ['websocket'], forceNew: true });
after(() => { s.close(); pub.close(); io.close(); });

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(state: string, sub: string, name = 'Ana Club') {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'EdDSA', kid: 'k1' })}.${b64({ iss: CLUB, aud: 'hunch', sub, email: 'a@x.test', name, nonce: state, iat: now, exp: now + 120, jti: randomUUID() })}`;
  return `${body}.${sign(null, Buffer.from(body), privateKey).toString('base64url')}`;
}

/** start, then come back from Club with a signed token; returns the redirect target. */
async function signIn(sub: string, tamper?: (state: string) => string, ret = '') {
  const start = await fetch(`${url}/auth/club/start${ret && `?return=${encodeURIComponent(ret)}`}`, { redirect: 'manual' });
  assert.equal(start.status, 303);
  const [cookie, retCookie] = start.headers.getSetCookie();
  assert.match(cookie, /^club_sso_state=[\w-]+; Path=\/auth\/club; Max-Age=600; HttpOnly; SameSite=Lax$/);
  const state = new URL(start.headers.get('location')!).searchParams.get('state')!;
  const back = tamper ? tamper(state) : state;
  const cookies = `${cookie.split(';')[0]}; ${retCookie.split(';')[0]}`;
  const cb = await fetch(`${url}/auth/club/callback?token=${token(state, sub)}&state=${back}`, { redirect: 'manual', headers: { cookie: cookies } });
  assert.equal(cb.status, 303);
  assert.match(cb.headers.get('set-cookie')!, /^club_sso_state=; .*Max-Age=0/);
  return cb.headers.get('location')!;
}
const ticketOf = (loc: string) => new URLSearchParams(loc.split('#')[1]).get('club')!;

test('club: adopts the device hunter, then finds it again by club_sub on a new device', async () => {
  const joined = await s.emitWithAck('public:join', { mode: 'classic', name: 'Ana' });
  const device = joined.token;
  const sub = randomUUID();

  const first = await s.emitWithAck('public:club', { ticket: ticketOf(await signIn(sub)), token: device });
  assert.deepEqual(first, { ok: true, token: device, name: 'Ana Club' }, 'the device keeps its own hunter');

  const other = await s.emitWithAck('public:club', { ticket: ticketOf(await signIn(sub)) });
  assert.equal(other.ok, true);
  assert.notEqual(other.token, device);
  const a = await s.emitWithAck('public:join', { mode: 'classic', name: 'Ana', token: device });
  const b = await s.emitWithAck('public:join', { mode: 'classic', name: 'Ana', token: other.token });
  assert.equal(b.you.pid, a.you.pid, 'a second device gets the same linked hunter');
});

test('club: a used ticket and a bad state are refused', async () => {
  const ticket = ticketOf(await signIn(randomUUID()));
  assert.equal((await s.emitWithAck('public:club', { ticket })).ok, true);
  assert.equal((await s.emitWithAck('public:club', { ticket })).ok, false);
  assert.equal(await signIn(randomUUID(), () => 'x'.repeat(32)), '/?club=failed');
});

test('club: returns to the page that started sign-in, never off-site', async () => {
  assert.match(await signIn(randomUUID(), undefined, '/?room=ABCD'), /^\/\?room=ABCD#club=/);
  assert.equal(await signIn(randomUUID(), () => 'x', '/?room=ABCD'), '/?room=ABCD&club=failed');
  assert.match(await signIn(randomUUID(), undefined, '//evil.test/x'), /^\/#club=/);
});
