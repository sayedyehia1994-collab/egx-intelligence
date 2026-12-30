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
 *   GATE_KV                   KV namespace (sessions + login rate limit)
 * Without all three the gate fails closed (503).
 *
 * SESSION MODEL: cookie value is sid.exp.sig where
 *   sig = HMAC-SHA256(signingKey, "v1|" + sid + "|" + exp)
 *   and sid must still exist in KV as sess:<sid> = <exp>.
 * /__logout deletes sess:<sid>, so a copied cookie stops working immediately.
 *
 * RATE LIMIT: 5 failed logins per IP per 15 minutes, counted in KV
 * (shared storage, not per-isolate memory).
 *
 * LIMITS: one shared password; a stolen cookie works until logout or expiry.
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
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

function randomSid() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
  return s;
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

function plain(status, text) {
  return new Response(text, { status: status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

function clearCookie() {
  return COOKIE_NAME + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
}

export default {
  async fetch(request, env) {
    const password = env.PRIVATE_SITE_PASSWORD;
    const signingKey = env.PRIVATE_SITE_SIGNING_KEY;
    if (!password || !signingKey || !env.GATE_KV) return plain(503, 'gate misconfigured');
    const url = new URL(request.url);
    const ip = clientKey(request);
    const cookie = readCookie(request, COOKIE_NAME);

    if (url.pathname === '/__logout') {
      const parts = cookie.split('.');
      if (parts.length === 3 && parts[0]) await env.GATE_KV.delete('sess:' + parts[0]);
      return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': clearCookie(), 'cache-control': 'no-store' } });
    }

    if (url.pathname === '/__gate' && request.method === 'POST') {
      const form = await request.formData();
      const submitted = String(form.get('password') || '');
      const next = String(form.get('next') || '/');
      const failKey = 'rl:' + ip;
      const fails = Number((await env.GATE_KV.get(failKey)) || 0);
      if (fails >= MAX_FAILS) return loginPage(next, 'محاولات كتير. جرّب بعد ١٥ دقيقة.');
      const a = await hmac(signingKey, 'pw|' + submitted);
      const b = await hmac(signingKey, 'pw|' + password);
      if (!sameStr(a, b)) {
        await env.GATE_KV.put(failKey, String(fails + 1), { expirationTtl: FAIL_WINDOW_SECONDS });
        return loginPage(next, 'كلمة السر غلط.');
      }
      await env.GATE_KV.delete(failKey);
      const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
      const sid = randomSid();
      await env.GATE_KV.put('sess:' + sid, String(exp), { expirationTtl: TTL_SECONDS });
      const sig = await hmac(signingKey, 'v1|' + sid + '|' + exp);
      const cookieOut = COOKIE_NAME + '=' + sid + '.' + exp + '.' + sig + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + TTL_SECONDS;
      const target = next.indexOf('/') === 0 ? next : '/';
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
            const live = await env.GATE_KV.get('sess:' + sid);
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
};
