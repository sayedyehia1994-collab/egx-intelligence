/**
 * egx-gate-store — the Durable Object behind the password gate of the private
 * EGX Intelligence site.
 *
 * Cloudflare Pages cannot create a Durable Object, so the class lives in this
 * standalone Worker and the Pages project binds it by script_name.
 *
 * This Worker serves nothing publicly: the default handler returns 404. The
 * Durable Object is reachable only through the binding stub from the Pages
 * Function, so no public HTTP route can read or change sessions.
 *
 * STORAGE RULES (enforced here, not only in the caller):
 *   key   must match ^(sess|rl):[A-Za-z0-9._:-]{1,64}$
 *         sess:<sid> where <sid> is 43 chars of base64url (32 random bytes)
 *         rl:<ip>
 *   value for sess: integer unix expiry
 *   value for rl:   { count: integer, resetAt: integer unix }
 *   anything else is rejected with 400. Operations: /get /put /delete /inc.
 *
 * The counter is incremented inside storage.transaction(), so concurrent
 * login attempts cannot interleave a read and a write.
 *
 * Deploy from gate-store/ with:  npx wrangler deploy
 */
const KEY_RE = /^(sess|rl):[A-Za-z0-9._:-]{1,64}$/;
const SID_RE = /^sess:[A-Za-z0-9_-]{43}$/;

function badRequest(msg) {
  return new Response(msg, { status: 400, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

function validKey(key) {
  return typeof key === 'string' && KEY_RE.test(key);
}

export class GateStore {
  constructor(state) {
    this.state = state;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const op = url.pathname;
    const key = url.searchParams.get('key');

    if (op === '/put') {
      const body = await request.json().catch(() => null);
      if (!body || !validKey(body.key)) return badRequest('invalid body key');
      if (body.key.indexOf('sess:') === 0) {
        if (!SID_RE.test(body.key)) return badRequest('invalid session key');
        if (!Number.isInteger(body.value) || body.value <= 0) return badRequest('session value must be an integer expiry');
      } else {
        const v = body.value;
        if (!v || typeof v !== 'object' || !Number.isInteger(v.count) || !Number.isInteger(v.resetAt)) {
          return badRequest('counter value must be {count:int, resetAt:int}');
        }
      }
      await this.state.storage.put(body.key, body.value);
      return Response.json({ ok: true });
    }

    if (op !== '/get' && op !== '/delete' && op !== '/inc') return badRequest('unknown operation');

    if (!validKey(key)) return badRequest('invalid key');
    if (key.indexOf('sess:') === 0 && !SID_RE.test(key)) return badRequest('invalid session key');

    if (op === '/get') {
      const v = await this.state.storage.get(key);
      return Response.json({ value: v === undefined ? null : v });
    }

    if (op === '/delete') {
      await this.state.storage.delete(key);
      return Response.json({ ok: true });
    }

    if (key.indexOf('rl:') !== 0) return badRequest('increment is only allowed on rl: keys');
    const windowSeconds = Number(url.searchParams.get('window') || 900);
    if (!Number.isInteger(windowSeconds) || windowSeconds < 60 || windowSeconds > 86400) {
      return badRequest('invalid window');
    }
    // SQLite-backed Durable Objects do not support storage.transaction().
    // blockConcurrencyWhile keeps the read-modify-write of the counter atomic
    // by holding every other event on this object until it resolves.
    const count = await this.state.blockConcurrencyWhile(async () => {
      const now = Math.floor(Date.now() / 1000);
      const cur = await this.state.storage.get(key);
      let n = 0;
      let resetAt = now + windowSeconds;
      if (cur && typeof cur === 'object' && Number(cur.resetAt) > now) {
        n = Number(cur.count) || 0;
        resetAt = Number(cur.resetAt);
      }
      n = n + 1;
      await this.state.storage.put(key, { count: n, resetAt: resetAt });
      return n;
    });
    return Response.json({ value: count });
  }
}

export default {
  async fetch() {
    return new Response('not public', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
};
