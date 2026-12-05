// Cached ChirpStack lists: shared calls, instant stale answers, correct after our own edits, all pages.
// Run: node test/chirpstackCache.test.js
process.env.CHIRPSTACK_API_URL = 'http://cs.test';
process.env.CHIRPSTACK_API_TOKEN = 'tok';
process.env.CHIRPSTACK_TENANT_ID = 'tenant-1';
process.env.CHIRPSTACK_LIST_CACHE_MS = '80';
const assert = require('assert');

let apps = [{ id: 'a1', name: 'one' }];
let delayMs = 0;
const calls = [];
global.fetch = async (url, opts = {}) => {
  const u = new URL(url); const method = opts.method || 'GET';
  calls.push(`${method} ${u.pathname}${u.search}`);
  await new Promise((r) => setTimeout(r, delayMs));
  const send = (body) => ({ ok: true, status: 200, text: async () => JSON.stringify(body) });
  if (method === 'GET' && u.pathname === '/api/applications') {
    const off = Number(u.searchParams.get('offset') || 0); const lim = Number(u.searchParams.get('limit'));
    return send({ result: apps.slice(off, off + lim) });
  }
  if (method === 'POST' && u.pathname === '/api/applications') { const a = JSON.parse(opts.body).application; apps = [...apps, { id: 'new-' + apps.length, name: a.name }]; return send({ id: 'x' }); }
  if (method === 'DELETE') { apps = apps.filter((a) => !u.pathname.endsWith('/' + a.id)); return send({}); }
  return send({ result: [] });
};
const Module = require('module'); const origLoad = Module._load;
Module._load = function (req, ...rest) {   // config/env.js needs dotenv and a full .env: give the service just what it reads
  if (req === '../config/env') return { CHIRPSTACK_API_URL: 'http://cs.test', CHIRPSTACK_API_TOKEN: 'tok', CHIRPSTACK_TENANT_ID: 'tenant-1', CHIRPSTACK_DEVICE_PROFILE_ID: '' };
  return origLoad.call(this, req, ...rest);
};
const cs = require('../src/services/chirpstack.service.js');
const listCalls = () => calls.filter((c) => c.startsWith('GET /api/applications')).length;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // first time + several asks at once = ONE call
  delayMs = 30;
  const [x, y, z] = await Promise.all([cs.listApplications(), cs.listApplications(), cs.listApplications()]);
  assert.strictEqual(listCalls(), 1); assert.deepStrictEqual(x.map((a) => a.id), ['a1']); assert.ok(!cs.isStaleResult(x));

  // fresh: no call at all, and instant
  const t0 = Date.now(); await cs.listApplications(); assert.ok(Date.now() - t0 < 20); assert.strictEqual(listCalls(), 1);

  // stale: answered at once from memory (marked stale), refreshed in the background
  await sleep(100);
  apps = [{ id: 'a1', name: 'one' }, { id: 'a2', name: 'two' }];   // changed directly in ChirpStack
  delayMs = 60;
  const t1 = Date.now(); const old = await cs.listApplications();
  assert.ok(Date.now() - t1 < 30, 'stale list must not wait for ChirpStack'); assert.ok(cs.isStaleResult(old)); assert.strictEqual(old.length, 1);
  await sleep(120);
  const upd = await cs.listApplications(); assert.strictEqual(upd.length, 2, 'the background refresh arrived'); assert.ok(!cs.isStaleResult(upd));

  // our own edit: never the old list afterwards
  delayMs = 0;
  await cs.createApplication({ name: 'three' });
  assert.deepStrictEqual((await cs.listApplications()).map((a) => a.name), ['one', 'two', 'three']);
  await cs.deleteApplication('a1');
  assert.deepStrictEqual((await cs.listApplications()).map((a) => a.id), ['a2', 'new-2']);

  // a list that was asked for BEFORE an edit must not be stored after it
  await sleep(100);
  delayMs = 80;
  const before = cs.listApplications();   // stale answer + background refresh of the pre-edit state starts
  await before;
  const edit = cs.createApplication({ name: 'four' });   // finishes after that refresh was started
  await edit; await sleep(200);
  delayMs = 0;
  assert.ok((await cs.listApplications()).some((a) => a.name === 'four'), 'edit visible, not overwritten by an older answer');

  // more than 100: every page
  apps = Array.from({ length: 230 }, (_, i) => ({ id: 'p' + i, name: 'n' + i }));
  await cs.deleteApplication('nothing');   // drops the cache
  assert.strictEqual((await cs.listApplications()).length, 230);

  console.log('chirpstack list cache: all checks passed');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
