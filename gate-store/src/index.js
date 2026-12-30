/**
 * egx-gate-store — the Durable Object that backs the password gate of the
 * private EGX Intelligence site.
 *
 * Cloudflare Pages cannot create a Durable Object itself, so the class lives
 * in this standalone Worker and the Pages project binds it by script_name.
 *
 * Deploy (from gate-store/):
 *   npx wrangler deploy
 *
 * wrangler.toml must contain:
 *   name = "egx-gate-store"
 *   main = "src/index.js"
 *   compatibility_date = "2026-01-01"
 *
 *   [[durable_objects.bindings]]
 *   name = "GATE_STORE"
 *   class_name = "GateStore"
 *
 *   [[migrations]]
 *   tag = "v1"
 *   new_sqlite_classes = ["GateStore"]
 *
 * Then, in the Pages project (egx-intelligence-private), Production AND
 * Preview settings each need their own binding:
 *   Variable name : SESSIONS
 *   Type          : Durable Object
 *   Class         : GateStore
 *   Script name   : egx-gate-store
 *
 * Production and Preview bindings point at the same Durable Object namespace,
 * so a preview URL is protected by the same gate and its logins touch the same
 * session store as production.
 *
 * The Worker itself serves nothing publicly: its default handler returns 404.
 */
export class GateStore {
  constructor(state) {
    this.state = state;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const key = url.searchParams.get('key');
    if (!key) return new Response('missing key', { status: 400 });

    if (url.pathname === '/get') {
      const v = await this.state.storage.get(key);
      return Response.json({ value: v === undefined ? null : v });
    }

    if (url.pathname === '/put') {
      const body = await request.json();
      await this.state.storage.put(body.key, body.value);
      return Response.json({ ok: true });
    }

    if (url.pathname === '/delete') {
      await this.state.storage.delete(key);
      return Response.json({ ok: true });
    }

    if (url.pathname === '/inc') {
      const windowSeconds = Number(url.searchParams.get('window') || 900);
      const now = Math.floor(Date.now() / 1000);
      const cur = await this.state.storage.get(key);
      let count = 0;
      let resetAt = now + windowSeconds;
      if (cur && typeof cur === 'object' && Number(cur.resetAt) > now) {
        count = Number(cur.count) || 0;
        resetAt = Number(cur.resetAt);
      }
      count = count + 1;
      await this.state.storage.put(key, { count: count, resetAt: resetAt });
      return Response.json({ value: count });
    }

    return new Response('bad op', { status: 400 });
  }
}

export default {
  async fetch() {
    return new Response('not public', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
};
