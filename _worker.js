/**
 * Password gate for the private EGX Intelligence deployment.
 *
 * WHAT THIS IS: a server-side password gate. Every request is checked at the
 * edge before any static asset is served. It is NOT an identity provider: it
 * does not know who you are, has no per-user accounts, no audit log and no way
 * to revoke a single session. The page says "password protected", not
 * "private to a person".
 *
 * SETUP (Cloudflare Workers with Static Assets; keep secrets out of git):
 *   1. Worker -> Settings -> Variables and Secrets:
 *        PRIVATE_SITE_PASSWORD     = the single password (secret)
 *        PRIVATE_SITE_SIGNING_KEY  = random string, 32+ chars (secret)
 *   2. In Wrangler config, set main = "_worker.js" and point assets.directory
 *      at the directory containing only the intended static site files.
 *      Set assets.binding = "ASSETS" for env.ASSETS.fetch and set
 *      assets.run_worker_first = true so the gate runs before every asset.
 *      Keep _worker.js out of that directory, or exclude it with an entry
 *      for _worker.js in the asset directory's .assetsignore.
 *   3. Deploy. Without both secrets the worker fails closed (503).
 *
 * LIMITS: one shared password; failed logins wait 1 second per response.
 * This delay does not limit concurrent attempts.
 * a leaked cookie stays valid until it expires (12h).
 */
const COOKIE_NAME = 'egx_gate';
const TTL_SECONDS = 60 * 60 * 12;
const FAILED_LOGIN_DELAY_MS = 1000;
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

export default {
  async fetch(request, env) {
    const password = env.PRIVATE_SITE_PASSWORD;
    const signingKey = env.PRIVATE_SITE_SIGNING_KEY;
    if (!password || !signingKey) {
      return new Response('gate misconfigured', { status: 503, headers: { 'cache-control': 'no-store' } });
    }
    const url = new URL(request.url);

    if (url.pathname === '/__gate' && request.method === 'POST') {
      const form = await request.formData();
      const submitted = String(form.get('password') || '');
      const next = String(form.get('next') || '/');
      const a = await hmac(signingKey, 'pw|' + submitted);
      const b = await hmac(signingKey, 'pw|' + password);
      if (!sameStr(a, b)) {
        await scheduler.wait(FAILED_LOGIN_DELAY_MS);
        return loginPage(next, 'كلمة السر غلط.');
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
    if (!wantsHtml) {
      return new Response('unauthorized', { status: 401, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
    }
    return loginPage(url.pathname + url.search, '');
  }
};
