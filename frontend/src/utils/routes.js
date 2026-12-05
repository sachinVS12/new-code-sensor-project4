// Every address of the site is defined here, once. Pages are opened by these paths
// (e.g. http://localhost:5173/admin/dashboard), never by typing a string somewhere else.
//
// The server keeps the same list in backend/src/config/routes.js (it answers 404 for anything else);
// frontend/test/routes.test.js fails if the two lists ever differ.

export const LOGIN_PATH = '/login';
export const FORGOT_PATH = '/forgot-password';
export const RESET_PATH = '/reset-password';
export const ADMIN_BASE = '/admin';

// page key (used by the sidebar and App.jsx) -> path
export const PAGE_PATHS = {
    dashboard: '/admin/dashboard',
    gateway: '/admin/gateway',
    location: '/admin/location',
    'node-creation': '/admin/device-creation',
    'device-profile': '/admin/device-profile',
    application: '/admin/application',
    tabular: '/admin/tabular-view',
    graph: '/admin/graph-view',
    downlink: '/admin/downlink',
    task: '/admin/task',
    analysis: '/admin/analysis',
    settings: '/admin/settings'
};

export const PAGE_TITLES = {
    dashboard: 'Dashboard',
    gateway: 'Gateway',
    location: 'Location',
    'node-creation': 'Device Creation',
    'device-profile': 'Device Profile',
    application: 'Application',
    tabular: 'Tabular View',
    graph: 'Graph View',
    downlink: 'Downlink',
    task: 'Task',
    analysis: 'Analysis',
    settings: 'Settings',
    'payload-view': 'Payload'
};

export const DEFAULT_PAGE = 'dashboard';
export const APP_TITLE = 'LoRaWAN Sensor Dashboard';

// Payload History / Payload Latest of one device: /admin/tabular-view/<devEui>/<history|latest>
export const PAYLOAD_MODES = ['history', 'latest'];
const PAYLOAD_PATH = /^\/admin\/tabular-view\/([0-9a-f]{16})\/(history|latest)$/;

const PAGE_BY_PATH = Object.fromEntries(Object.entries(PAGE_PATHS).map(([page, path]) => [path, page]));

// "/Admin/Task/" and "/admin/task" are the same address
export function normalizePath(pathname) {
    const p = String(pathname || '/').toLowerCase().replace(/\/{2,}/g, '/').replace(/\/+$/, '');
    return p === '' ? '/' : p;
}

export const pathFor = (page) => PAGE_PATHS[page] || PAGE_PATHS[DEFAULT_PAGE];

export function payloadPath(devEui, mode) {
    const eui = String(devEui || '').trim().toLowerCase();
    const m = PAYLOAD_MODES.includes(mode) ? mode : 'history';
    return `${PAGE_PATHS.tabular}/${eui}/${m}`;
}

// What an address is:
//   { kind: 'root' }                      "/" or "/admin"  -> goes to the dashboard
//   { kind: 'login' | 'forgot' | 'reset' }
//   { kind: 'page', page }                one of PAGE_PATHS
//   { kind: 'payload', page: 'payload-view', devEui, mode }
//   { kind: 'notfound' }
export function resolveRoute(pathname) {
    const path = normalizePath(pathname);
    if (path === '/' || path === ADMIN_BASE) return { kind: 'root' };
    if (path === LOGIN_PATH) return { kind: 'login' };
    if (path === FORGOT_PATH) return { kind: 'forgot' };
    if (path === RESET_PATH) return { kind: 'reset' };
    if (PAGE_BY_PATH[path]) return { kind: 'page', page: PAGE_BY_PATH[path] };
    const m = PAYLOAD_PATH.exec(path);
    if (m) return { kind: 'payload', page: 'payload-view', devEui: m[1], mode: m[2] };
    return { kind: 'notfound' };
}

export const dashboardPath = () => PAGE_PATHS[DEFAULT_PAGE];

// The trail shown in the top bar: Dashboard > Gateway, Dashboard > Settings, ...
// A crumb with a `path` is a link back to that page; the last crumb is the open page and has no path.
//   dashboard         ->  Dashboard
//   any other page    ->  Dashboard > <page>
//   payload history   ->  Dashboard > Tabular View > Payload History   (or Payload Latest)
export function breadcrumbsFor(route) {
    const page = (route && route.page) || DEFAULT_PAGE;
    const home = { label: PAGE_TITLES[DEFAULT_PAGE], path: PAGE_PATHS[DEFAULT_PAGE] };
    if (page === DEFAULT_PAGE) return [{ label: home.label }];
    if (page === 'payload-view') {
        return [home, { label: PAGE_TITLES.tabular, path: PAGE_PATHS.tabular }, { label: route && route.mode === 'latest' ? 'Payload Latest' : 'Payload History' }];
    }
    return [home, { label: PAGE_TITLES[page] || '' }];
}
