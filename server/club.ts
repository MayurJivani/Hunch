// "Sign in with Futile Club" (Club's SSO.md): /auth/club/start and /auth/club/callback.
// The callback cannot see the device's hunter token (it lives in localStorage), so it hands the page a
// one-use ticket in the URL fragment; the page trades it, with its token, over the socket (public:club).
import type { IncomingMessage, ServerResponse } from 'node:http';
import { STATE_COOKIE, createClubSso } from './club-sso.js';

type Sso = ReturnType<typeof createClubSso>;

const cookie = (req: IncomingMessage, name: string) =>
  (req.headers.cookie ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
const RETURN_COOKIE = 'club_return';
// Only same-site, cookie-safe paths, so the return cannot become an open redirect.
const local = (p: string | null | undefined) => (p && /^\/(?!\/)[\w\-./?=&]{0,200}$/.test(p) ? p : '/');

/** Returns a request handler that answers /auth/club/* and returns false for anything else. */
export function clubRoutes(sso: Sso | null, ticket: (p: { sub: string; name: string | null }) => string) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (!url.pathname.startsWith('/auth/club/')) return false;
    const back = (to: string) => res.writeHead(303, { location: to, 'cache-control': 'no-store' }).end();
    if (!sso) { console.error('club sign-in: PUBLIC_URL is not set'); back('/?club=failed'); return true; }
    const secure = sso.callback.startsWith('https:') || req.headers['x-forwarded-proto'] === 'https';
    const set = (value: string, maxAge: number, name: string = STATE_COOKIE) =>
      `${name}=${value}; Path=/auth/club; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;

    if (url.pathname === '/auth/club/start') {
      const { url: to, state } = sso.start();
      const ret = local(url.searchParams.get('return'));
      res.writeHead(303, { location: to, 'set-cookie': [set(state, 600), set(ret, 600, RETURN_COOKIE)], 'cache-control': 'no-store' }).end();
    } else if (url.pathname === '/auth/club/callback') {
      res.setHeader('set-cookie', [set('', 0), set('', 0, RETURN_COOKIE)]);
      const ret = local(cookie(req, RETURN_COOKIE));
      try {
        const player = await sso.finish(Object.fromEntries(url.searchParams), cookie(req, STATE_COOKIE));
        back(`${ret}#club=${ticket(player)}`);
      } catch (e) {
        console.error('club sign-in failed:', e instanceof Error ? e.message : e);
        back(`${ret}${ret.includes('?') ? '&' : '?'}club=failed`);
      }
    } else res.writeHead(404).end();
    return true;
  };
}
