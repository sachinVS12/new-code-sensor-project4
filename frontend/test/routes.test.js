// Addresses of the site and the ID helpers. Run: node test/routes.test.js
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { PAGE_PATHS, PAGE_TITLES, LOGIN_PATH, FORGOT_PATH, RESET_PATH, ADMIN_BASE, resolveRoute, normalizePath, pathFor, payloadPath, breadcrumbsFor } from '../src/utils/routes.js';
import { sameId, euiParam, asList } from '../src/utils/ids.js';

const server = createRequire(import.meta.url)('../../backend/src/config/routes.js');

// ---- every sidebar page has an address and a title, and resolves back to itself
for (const [page, path] of Object.entries(PAGE_PATHS)) {
    assert.ok(path.startsWith(ADMIN_BASE + '/'), `${page}: ${path}`);
    assert.deepStrictEqual(resolveRoute(path), { kind: 'page', page }, path);
    assert.ok(PAGE_TITLES[page], `${page} has a title`);
}
assert.strictEqual(PAGE_PATHS.dashboard, '/admin/dashboard');
assert.strictEqual(new Set(Object.values(PAGE_PATHS)).size, Object.keys(PAGE_PATHS).length, 'no two pages share an address');

// ---- the server and the UI know exactly the same addresses
assert.deepStrictEqual([...server.ADMIN_PAGES].sort(), Object.values(PAGE_PATHS).sort(), 'backend/src/config/routes.js ADMIN_PAGES = utils/routes.js PAGE_PATHS');
assert.deepStrictEqual([...server.PUBLIC_PATHS].sort(), ['/', FORGOT_PATH, LOGIN_PATH, RESET_PATH].sort());
assert.strictEqual(server.ADMIN_BASE, ADMIN_BASE);
const samples = ['/', '/admin', '/admin/', '/login', '/forgot-password', '/reset-password', ...Object.values(PAGE_PATHS), '/Admin/Task/',
    '/admin/tabular-view/0011223344556677/history', '/admin/tabular-view/0011223344556677/latest', '/admin/tabular-view/0011223344556677/x',
    '/admin/tabular-view/zz/history', '/dashboard', '/admin/dashbord', '/admin/dashboard/extra', '/index.html', '/api/nodes'];
for (const p of samples) {
    assert.strictEqual(resolveRoute(p).kind !== 'notfound', server.isUiPath(p), `server and UI agree on ${p}`);
}

// ---- the trail in the top bar: Dashboard > page, Dashboard alone on the dashboard, "Dashboard" always links back
assert.deepStrictEqual(breadcrumbsFor(resolveRoute('/admin/dashboard')), [{ label: 'Dashboard' }]);
assert.deepStrictEqual(breadcrumbsFor(resolveRoute('/admin/settings')), [{ label: 'Dashboard', path: '/admin/dashboard' }, { label: 'Settings' }]);
assert.deepStrictEqual(breadcrumbsFor(resolveRoute('/admin/gateway')), [{ label: 'Dashboard', path: '/admin/dashboard' }, { label: 'Gateway' }]);
assert.deepStrictEqual(breadcrumbsFor(resolveRoute('/admin/tabular-view/0011223344556677/latest')),
    [{ label: 'Dashboard', path: '/admin/dashboard' }, { label: 'Tabular View', path: '/admin/tabular-view' }, { label: 'Payload Latest' }]);
assert.strictEqual(breadcrumbsFor(resolveRoute('/admin/tabular-view/0011223344556677/history')).at(-1).label, 'Payload History');
assert.deepStrictEqual(breadcrumbsFor({ kind: 'root' }), [{ label: 'Dashboard' }], 'the root opens the dashboard');
for (const [page, path] of Object.entries(PAGE_PATHS)) {
    const trail = breadcrumbsFor(resolveRoute(path));
    assert.strictEqual(trail.at(-1).label, PAGE_TITLES[page], `${page}: the last crumb is the page`);
    assert.strictEqual(trail.at(-1).path, undefined, `${page}: the open page is not a link`);
    if (page !== 'dashboard') assert.strictEqual(trail[0].path, PAGE_PATHS.dashboard, `${page}: the trail starts with a link to the dashboard`);
    for (const c of trail.slice(0, -1)) assert.ok(Object.values(PAGE_PATHS).includes(c.path), `${page}: every link goes to a real page`);
}

// ---- what an address means
assert.deepStrictEqual(resolveRoute('/'), { kind: 'root' });
assert.deepStrictEqual(resolveRoute('/admin'), { kind: 'root' });
assert.deepStrictEqual(resolveRoute('/Admin/Dashboard/'), { kind: 'page', page: 'dashboard' });
assert.deepStrictEqual(resolveRoute('/login'), { kind: 'login' });
assert.deepStrictEqual(resolveRoute('/forgot-password'), { kind: 'forgot' });
assert.deepStrictEqual(resolveRoute('/reset-password'), { kind: 'reset' });
assert.deepStrictEqual(resolveRoute('/admin/tabular-view/0011AABB44556677/LATEST'), { kind: 'payload', page: 'payload-view', devEui: '0011aabb44556677', mode: 'latest' });
assert.strictEqual(resolveRoute('/admin/dashbord').kind, 'notfound');
assert.strictEqual(resolveRoute('/admin/tabular-view/123/history').kind, 'notfound');
assert.strictEqual(normalizePath('//a//b//'), '/a/b');

// ---- building addresses
assert.strictEqual(pathFor('task'), '/admin/task');
assert.strictEqual(pathFor('nope'), '/admin/dashboard');
assert.strictEqual(payloadPath('0011AABB44556677', 'history'), '/admin/tabular-view/0011aabb44556677/history');
assert.strictEqual(payloadPath('0011223344556677', 'weird'), '/admin/tabular-view/0011223344556677/history');
assert.strictEqual(resolveRoute(payloadPath('0011AABB44556677', 'latest')).devEui, '0011aabb44556677');

// ---- ID helpers
assert.ok(sameId('AABB', 'aabb ')); assert.ok(!sameId('aabb', 'aabc')); assert.ok(sameId('', null));
assert.strictEqual(euiParam(' 0011AABB44556677 '), '0011aabb44556677');
assert.strictEqual(euiParam('a&b=c'), 'a%26b%3Dc');
assert.deepStrictEqual(asList({ error: 'x' }), []); assert.deepStrictEqual(asList([1]), [1]);

console.log('routes (frontend): all checks passed');
