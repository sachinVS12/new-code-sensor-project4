// Which addresses the server answers with the UI (200) and which with a 404. Run: node test/routes.test.js
const assert = require('assert');
const { isUiPath, normalizePath } = require('../src/config/routes.js');

for (const ok of ['/', '/admin', '/admin/', '/login', '/forgot-password', '/reset-password', '/admin/dashboard', '/admin/dashboard/', '/Admin/Dashboard',
  '/admin/gateway', '/admin/location', '/admin/device-creation', '/admin/device-profile', '/admin/application', '/admin/tabular-view', '/admin/graph-view', '/admin/downlink', '/admin/task', '/admin/analysis', '/admin/settings',
  '/admin/tabular-view/0011223344556677/history', '/admin/tabular-view/0011223344556677/latest', '/admin/tabular-view/0011AABB44556677/latest']) {
  assert.ok(isUiPath(ok), `${ok} should open the UI`);
}
for (const bad of ['/dashboard', '/admin/dashbord', '/admin/dashboard/extra', '/admin/tabular-view/xyz/history', '/admin/tabular-view/0011223344556677', '/admin/tabular-view/0011223344556677/other',
  '/index.html', '/api/nodes', '/assets/app.js', '/admin//../etc']) {
  assert.ok(!isUiPath(bad), `${bad} should be a 404`);
}
assert.strictEqual(normalizePath('//admin//task//'), '/admin/task');
assert.strictEqual(normalizePath(''), '/');
console.log('routes (server): all checks passed');
