import assert from 'node:assert/strict';
import worker, { GateLimiter } from '../_worker.js';

const origin = 'https://gate.example';
const secrets = { PRIVATE_SITE_PASSWORD: 'fixture', PRIVATE_SITE_SIGNING_KEY: 'local-test-only' };

function login(env, password, next = '/', ip = '192.0.2.1') {
  return worker.fetch(new Request(origin + '/__gate', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': ip },
    body: new URLSearchParams({ password, next })
  }), env);
}

// Model the Durable Object event gate, leaving storage operations asynchronous.
function namespace(records) {
  const objects = new Map();
  return {
    idFromName: ip => ip,
    get(ip) {
      if (!objects.has(ip)) {
        let queue = Promise.resolve();
        const limiter = new GateLimiter({
          blockConcurrencyWhile(fn) {
            queue = queue.then(fn);
            return queue;
          },
          storage: {
            get: async () => records.get(ip),
            put: async (_, value) => records.set(ip, value),
            delete: async () => records.delete(ip)
          }
        });
        objects.set(ip, { fetch: (url, init) => limiter.fetch(new Request(url, init)) });
      }
      return objects.get(ip);
    }
  };
}

const records = new Map();
const env = { ...secrets, GATE_LIMITER: namespace(records) };
const burst = await Promise.all(Array.from({ length: 8 }, () => login(env, 'wrong')));
assert.ok(burst.every(r => r.status === 401 && !r.headers.has('set-cookie')));
const pages = await Promise.all(burst.map(r => r.text()));
assert.equal(pages.filter(page => page.includes('محاولات كتير')).length, 3);
assert.equal((await login(env, 'fixture')).status, 401);
assert.equal((await login(env, 'fixture', '/', '192.0.2.2')).status, 303);
records.get('192.0.2.1').until = Date.now() - 1;
assert.equal((await login(env, 'wrong')).status, 401);
assert.equal(records.get('192.0.2.1').count, 1);
assert.equal((await login(env, 'fixture')).status, 303);
assert.equal(records.size, 0);

const ipv6 = '2001:db8:0:7::1';
const samePrefix = '2001:0DB8:0000:0007:ABCD:0:0:2';
const otherPrefix = '2001:db8:0:8::1';
const ipv6Failures = await Promise.all(Array.from({ length: 5 }, () => login(env, 'wrong', '/', ipv6)));
assert.ok(ipv6Failures.every(r => r.status === 401));
const prefixDenied = await login(env, 'fixture', '/', samePrefix);
assert.equal(prefixDenied.status, 401);
assert.match(await prefixDenied.text(), /محاولات كتير/);
assert.equal((await login(env, 'fixture', '/', otherPrefix)).status, 303);

const broken = new Map();
broken.set = () => { throw new Error('storage unavailable'); };
const started = performance.now();
const denied = await login({ ...secrets, GATE_LIMITER: namespace(broken) }, 'wrong');
assert.equal(denied.status, 401);
assert.ok(performance.now() - started >= 390);
assert.match(await denied.text(), /<form /);
assert.equal(denied.headers.get('set-cookie'), null);
assert.equal((await login({ ...secrets, GATE_KV: {} }, 'fixture')).status, 401);
assert.equal((await login(secrets, 'fixture', '/reports?q=1')).headers.get('location'), origin + '/reports?q=1');
// A literal ampersand in the URL must survive HTML attribute parsing.
const returnPath = '/reports?q=a&copy;b&view=summary';
const form = await worker.fetch(new Request(origin + returnPath, {
  headers: { Accept: 'text/html' }
}), secrets);
assert.equal(form.status, 401);
assert.ok((await form.text()).includes('name="next" value="/reports?q=a&amp;copy;b&amp;view=summary"'));
assert.equal((await login(secrets, 'fixture', returnPath)).headers.get('location'), origin + returnPath);
console.log('Password Worker checks passed');
