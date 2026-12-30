/**
 * Password gate for the private EGX Intelligence deployment.
 *
 * WHAT THIS IS: a server-side password gate checked at the edge before any
 * static asset is served. It is NOT an identity provider: no accounts, no
 * audit log, no per-user revocation. The page says "password protected",
 * not "private to a person".
 *
 * SETUP (Cloudflare; keep secrets out of git):
 *   1. Set PRIVATE_SITE_PASSWORD and PRIVATE_SITE_SIGNING_KEY as encrypted
 *      secrets in Settings -> Variables and Secrets. Use a random signing key
 *      of at least 32 characters. Without both secrets the gate returns 503.
 *   2. For optional rate limiting, bind GATE_LIMITER to the GateLimiter
 *      Durable Object below (Wrangler durable_objects.bindings, migration
 *      new_sqlite_classes = ["GateLimiter"]). For Pages, deploy the class
 *      in a separate Worker and bind that namespace to Pages.
 *      Replace GATE_KV before rollout: KV alone cannot serialize attempts
 *      and will deny logins. With neither binding only the delay applies.
 *      The failure budget is per IPv4 address or IPv6 /64.
 *   3. On Cloudflare Pages, place _worker.js in the build output directory
 *      to run in advanced mode before static assets.
 *      On Workers with Static Assets, set main = "_worker.js" in Wrangler,
 *      point assets.directory at the intended static site files, and set
 *      assets.binding = "ASSETS" and assets.run_worker_first = true.
 *      Keep _worker.js outside assets.directory or exclude it via .assetsignore
 *      in that directory so it is not uploaded as a static asset.
 *
 * ROUTES: POST /__gate (login), GET|POST /__logout (clears the cookie).
 * LIMITS: one shared password; a leaked cookie is valid until it expires (12h).
 * The fixed delay applies per failed response and does not limit concurrency.
 */
const COOKIE_NAME = 'egx_gate';
const TTL_SECONDS = 60 * 60 * 12;
const MAX_FAILS = 5;
const FAIL_WINDOW_SECONDS = 15 * 60;
const enc = new TextEncoder();

function b64url(buf) {
  let s = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmac(keyStr, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(keyStr), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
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
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
  if (!ip.includes(':')) return ip;
  if (!/^[0-9a-f:.]+$/i.test(ip)) return 'unknown';

  try {
    // Use the URL parser to validate and canonicalize the IPv6 literal.
    const host = new URL('http://[' + ip + ']/').hostname.slice(1, -1);
    const [left, right] = host.split('::');
    const groups = left ? left.split(':') : [];
    if (right !== undefined) {
      const tail = right ? right.split(':') : [];
      groups.push(...Array(8 - groups.length - tail.length).fill('0'), ...tail);
    }
    return groups.slice(0, 4).join(':') + '::/64';
  } catch {
    return 'unknown';
  }
}

// One object per client. Only password HMACs cross the binding.
export class GateLimiter {
  constructor(state) {
    this.state = state;
  }

  async fetch(request) {
    const { submitted, expected } = await request.json();
    const status = await this.state.blockConcurrencyWhile(async () => {
      const storage = this.state.storage;
      const previous = await storage.get('failures');
      const now = Date.now();
      const count = previous && previous.until > now ? previous.count : 0;
      if (count >= MAX_FAILS) return 429;

      if (sameStr(submitted, expected)) {
        if (previous) await storage.delete('failures');
        return 204;
      }
      await storage.put('failures', { count: count + 1, until: now + FAIL_WINDOW_SECONDS * 1000 });
      return 401;
    });
    return new Response(null, { status });
  }
}

async function checkLogin(env, ip, submitted, expected) {
  if (!env.GATE_LIMITER) {
    if (env.GATE_KV) return 503;
    return sameStr(submitted, expected) ? 204 : 401;
  }
  try {
    const id = env.GATE_LIMITER.idFromName(ip);
    const result = await env.GATE_LIMITER.get(id).fetch('https://gate.internal/check', {
      method: 'POST',
      body: JSON.stringify({ submitted, expected })
    });
    return result.status;
  } catch {
    console.error('gate: login limiter unavailable');
    return 503;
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
    + '<input type="hidden" name="next" value="' + nextPath.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '">'
    + '<button type="submit">دخول</button>'
    + (message ? '<div class="err">' + message + '</div>' : '')
    + '</form></body></html>';
  return new Response(html, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

function plain(status, text) {
  return new Response(text, { status: status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    const password = env.PRIVATE_SITE_PASSWORD;
    const signingKey = env.PRIVATE_SITE_SIGNING_KEY;
    if (!password || !signingKey) return plain(503, 'gate misconfigured');
    const url = new URL(request.url);
    const ip = clientKey(request);

    if (url.pathname === '/__logout') {
      return new Response(null, {
        status: 303,
        headers: { location: '/', 'set-cookie': COOKIE_NAME + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0', 'cache-control': 'no-store' }
      });
    }

    if (url.pathname === '/__gate' && request.method === 'POST') {
      const form = await request.formData();
      const submitted = String(form.get('password') || '');
      const next = String(form.get('next') || '/');
      const a = await hmac(signingKey, 'pw|' + submitted);
      const b = await hmac(signingKey, 'pw|' + password);
      const status = await checkLogin(env, ip, a, b);
      if (status === 429) {
        return loginPage(next, 'محاولات كتير. جرّب بعد ١٥ دقيقة.');
      }
      if (status !== 204) {
        await new Promise(function (r) { setTimeout(r, 400); });
        return loginPage(next, status === 401 ? 'كلمة السر غلط.' : 'الدخول غير متاح مؤقتًا. جرّب بعد شوية.');
      }
      const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
      const sig = await hmac(signingKey, 'v1|' + exp);
      const cookie = COOKIE_NAME + '=' + exp + '.' + sig + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + TTL_SECONDS;
      let target = '/';
      if (next.startsWith('/')) {
        try {
          const redirect = new URL(next, url.origin);
          if (redirect.origin === url.origin) target = redirect.href;
        } catch {
          // Fall back to the site root if the URL cannot be parsed.
        }
      }
      return new Response(null, { status: 303, headers: { location: target, 'set-cookie': cookie, 'cache-control': 'no-store' } });
    }

    const cookie = readCookie(request, COOKIE_NAME);
    if (cookie) {
      const dot = cookie.indexOf('.');
      const exp = Number(cookie.slice(0, dot));
      const sig = cookie.slice(dot + 1);
      if (exp && exp > Math.floor(Date.now() / 1000)) {
        const want = await hmac(signingKey, 'v1|' + exp);
        if (sameStr(sig, want)) {
          const res = await env.ASSETS.fetch(request);
          const out = new Response(res.body, res);
          out.headers.set('cache-control', 'private, no-store');
          return out;
        }
      }
    }

    const wantsHtml = (request.headers.get('Accept') || '').indexOf('text/html') !== -1;
    if (!wantsHtml) return plain(401, 'unauthorized');
    return loginPage(url.pathname + url.search, '');
  }
};
