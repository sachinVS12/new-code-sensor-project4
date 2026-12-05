// Addresses of the web UI. The UI is one page (index.html) that shows the right screen for the address,
// so the server answers index.html (200) for these and a real 404 for everything else.
//
// Keep in sync with frontend/src/utils/routes.js (frontend/test/routes.test.js checks that they match).

const PUBLIC_PATHS = ["/", "/login", "/forgot-password", "/reset-password"];
const ADMIN_BASE = "/admin";
const ADMIN_PAGES = [
  "/admin/dashboard",
  "/admin/gateway",
  "/admin/location",
  "/admin/device-creation",
  "/admin/device-profile",
  "/admin/application",
  "/admin/tabular-view",
  "/admin/graph-view",
  "/admin/downlink",
  "/admin/task",
  "/admin/analysis",
  "/admin/settings",
];
const PAYLOAD_PATH = /^\/admin\/tabular-view\/[0-9a-f]{16}\/(history|latest)$/;

// "/Admin/Task/" is the same address as "/admin/task"
function normalizePath(pathname) {
  const p = String(pathname || "/").toLowerCase().replace(/\/{2,}/g, "/").replace(/\/+$/, "");
  return p === "" ? "/" : p;
}

function isUiPath(pathname) {
  const p = normalizePath(pathname);
  return PUBLIC_PATHS.includes(p) || p === ADMIN_BASE || ADMIN_PAGES.includes(p) || PAYLOAD_PATH.test(p);
}

module.exports = { PUBLIC_PATHS, ADMIN_BASE, ADMIN_PAGES, PAYLOAD_PATH, normalizePath, isUiPath };
