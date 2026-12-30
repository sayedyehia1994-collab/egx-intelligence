/**
 * Password gate for the private EGX Intelligence deployment.
 *
 * Server-side gate checked at the edge before any static asset is served.
 * NOT an identity provider: one shared password, no accounts, no audit log.
 * The page says "password protected", not "private to a person".
 *
 * REQUIRED BINDINGS (Cloudflare only, never in git):
 *   PRIVATE_SITE_PASSWORD     secret
 *   PRIVATE_SITE_SIGNING_KEY  secret
 *   SESSIONS                  Durable Object binding -> class GateStore
 * Without all three the gate fails closed (503).
 *
 * WHY A DURABLE OBJECT: sessions must be revocable. KV reads can be stale for
 * up to 60 seconds. A SQLite backed Durable Object is strongly consistent
 * (Workers Free plan), so /__logout ends the session on the next request, and
 * the login counter is incremented atomically inside one object instance.
 *
 * COOKIE: sid.exp.sig
 *   sid = 32 random bytes, base64url
 *   sig = HMAC-SHA256(signingKey, "v1|" + sid + "|" + exp)
 *   every protected request re-checks signature, exp and the stored session.
 *
 * RATE LIMIT: 5 login attempts per IP per 15 minutes, counted atomically in
 * the same strongly consistent store. No KV anywhere on the request path.
 */
const COOKIE_NAME = 'egx_gate';
const TTL_SECONDS = 60 * 60 * 12;
const MAX_FAILS = 5;
const FAIL_WINDOW_SECONDS = 15 * 60;
const enc = new TextEncoder();

function b64urlFromBytes(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmac(keyStr, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(keyStr), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64urlFromBytes(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg))));
}

function sameStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

function readCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  const parts = raw.split(';');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim();
    if (p.indexOf(name + '=') === 0) return p.slice(name.length + 1);
  }
  return '';
}

function clientKey(request) {
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

function newSid() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return b64urlFromBytes(b);
}

class GateUnavailable extends Error {}

async function stubFor(env, name) {
  try {
    const id = env.SESSIONS.idFromName(name);
    return env.SESSIONS.get(id);
  } catch (e) { throw new GateUnavailable('session store unavailable'); }
}

async function storeGet(env, name, key) {
  const stub = await stubFor(env, name);
  try {
    const res = await stub.fetch('https://gate/get?key=' + encodeURIComponent(key));
    const body = await res.json();
    return body.value === undefined ? null : body.value;
  } catch (e) { throw new GateUnavailable('read failed'); }
}

async function storePut(env, name, key, value) {
  const stub = await stubFor(env, name);
  try {
    await stub.fetch('https://gate/put', { method: 'POST', body: JSON.stringify({ key: key, value: value }) });
  } catch (e) { throw new GateUnavailable('write failed'); }
}

async function storeDelete(env, name, key) {
  const stub = await stubFor(env, name);
  try {
    await stub.fetch('https://gate/delete?key=' + encodeURIComponent(key));
  } catch (e) { throw new GateUnavailable('delete failed'); }
}

async function storeIncrement(env, name, key, windowSeconds) {
  const stub = await stubFor(env, name);
  try {
    const res = await stub.fetch('https://gate/inc?key=' + encodeURIComponent(key) + '&window=' + windowSeconds);
    const body = await res.json();
    return Number(body.value);
  } catch (e) { throw new GateUnavailable('increment failed'); }
}

export class GateStore {
  constructor(state) {
    this.state = state;
  }
  async fetch(request) {
    const url = new URL(request.url);
    const key = url.searchParams.get('key');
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

function loginPage(nextPath, message) {
  const html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="robots" content="noindex,nofollow">'
    + '<title>صفحة محمية بكلمة سر</title>'
    + '<style>body{margin:0;background:#0b1220;color:#e7eef8;font-family:Tahoma,Arial,sans-serif;display:grid;place-items:center;min-height:100vh}'
    + 'form{background:#142238;border:1px solid #23344c;border-radius:14px;padding:26px;width:min(340px,90vw)}'
    + 'h1{font-size:17px;margin:0 0 6px}p{font-size:12px;color:#8ea2ba;line-height:1.9;margin:0 0 16px}'
    + 'input{width:100%;padding:11px;border-radius:9px;border:1px solid #23344c;background:#0f1a2b;color:#fff;font:inherit}'
    + 'button{margin-top:12px;width:100%;padding:11px;border:0;border-radius:9px;background:#1c7e79;color:#fff;font:inherit;font-weight:700}'
    + '.err{color:#ffaaa5;font-size:12px;margin-top:10px}</style></head><body><form method="POST" action="/__gate">'
    + '<h1>هذه الصفحة محمية بكلمة سر</h1>'
    + '<p>مش نسخة بهوية مستخدم: كلمة سر واحدة تحمي كل الملفات. من غير الكلمة مش هتقدر تفتح أي صفحة أو ملف بيانات.</p>'
    + '<input type="password" name="password" autocomplete="current-password" placeholder="كلمة السر" required autofocus>'
    + '<input type="hidden" name="next" value="' + nextPath.replace(/"/g, '&quot;') + '">'
    + '<button type="submit">دخول</button>'
    + (message ? '<div class="err">' + message + '</div>' : '')
    + '</form></body></html>';
  return new Response(html, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

function safeRedirectTarget(next, origin) {
  try {
    const target = new URL(next, origin);
    if (target.origin !== origin || target.username || target.password) return '/';
    return target.pathname + target.search + target.hash;
  } catch (e) {
    return '/';
  }
}

function plain(status, text) {
  return new Response(text, { status: status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

async function handle(request, env) {
  const password = env.PRIVATE_SITE_PASSWORD;
  const signingKey = env.PRIVATE_SITE_SIGNING_KEY;
  if (!password || !signingKey || !env.SESSIONS) return plain(503, 'gate misconfigured');
  const url = new URL(request.url);
  const ip = clientKey(request);
  const cookie = readCookie(request, COOKIE_NAME);

  if (url.pathname === '/__logout') {
    const parts = cookie.split('.');
    if (parts.length === 3 && parts[0]) await storeDelete(env, 'sess:' + parts[0], 'exp');
    return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': COOKIE_NAME + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0', 'cache-control': 'no-store' } });
  }

  if (url.pathname === '/__gate' && request.method === 'POST') {
    const form = await request.formData();
    const submitted = String(form.get('password') || '');
    const next = String(form.get('next') || '/');
    const rlName = 'rl:' + ip;
    const attempt = await storeIncrement(env, rlName, 'n', FAIL_WINDOW_SECONDS);
    if (attempt > MAX_FAILS) return loginPage(next, 'محاولات كتير. جرّب بعد ١٥ دقيقة.');
    const a = await hmac(signingKey, 'pw|' + submitted);
    const b = await hmac(signingKey, 'pw|' + password);
    if (!sameStr(a, b)) return loginPage(next, 'كلمة السر غلط.');
    await storeDelete(env, rlName, 'n');
    const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
    const sid = newSid();
    await storePut(env, 'sess:' + sid, 'exp', exp);
    const sig = await hmac(signingKey, 'v1|' + sid + '|' + exp);
    const cookieOut = COOKIE_NAME + '=' + sid + '.' + exp + '.' + sig + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + TTL_SECONDS;
    const target = safeRedirectTarget(next, url.origin);
    return new Response(null, { status: 303, headers: { location: target, 'set-cookie': cookieOut, 'cache-control': 'no-store' } });
  }

  if (cookie) {
    const parts = cookie.split('.');
    if (parts.length === 3) {
      const sid = parts[0];
      const exp = Number(parts[1]);
      const sig = parts[2];
      const now = Math.floor(Date.now() / 1000);
      if (sid && exp && exp > now) {
        const want = await hmac(signingKey, 'v1|' + sid + '|' + exp);
        if (sameStr(sig, want)) {
          const live = await storeGet(env, 'sess:' + sid, 'exp');
          if (live !== null && Number(live) === exp) {
            const res = await env.ASSETS.fetch(request);
            const out = new Response(res.body, res);
            out.headers.set('cache-control', 'private, no-store');
            return out;
          }
        }
      }
    }
  }

  const wantsHtml = (request.headers.get('Accept') || '').indexOf('text/html') !== -1;
  if (!wantsHtml) return plain(401, 'unauthorized');
  return loginPage(url.pathname + url.search, '');
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (e) {
      return plain(503, 'gate unavailable');
    }
  }
};
