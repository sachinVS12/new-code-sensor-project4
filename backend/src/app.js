const fs = require("fs");
const path = require("path");
const express = require("express");
const routes = require("./routes");
const { FRONTEND_DIST, RATE_LIMIT_PER_MINUTE, TRUST_PROXY, JSON_BODY_LIMIT } = require("./config/env");
const { isUiPath } = require("./config/routes");
const { securityHeaders, createRateLimiter, apiNotFound, errorHandler } = require("./middleware/security");
const { createRequireAuth, originGuard } = require("./middleware/auth");
const { auth, AUTH_DISABLED } = require("./services/auth.instance");

const app = express();

app.disable("x-powered-by");
if (TRUST_PROXY) app.set("trust proxy", /^\d+$/.test(TRUST_PROXY) ? Number(TRUST_PROXY) : TRUST_PROXY);

app.use(securityHeaders);
app.use(express.json({ limit: JSON_BODY_LIMIT }));

// REST API
// log any API call slower than SLOW_API_MS (default 1000 ms): "which request makes the screen wait" is then in the console
const SLOW_API_MS = Number(process.env.SLOW_API_MS) > 0 ? Number(process.env.SLOW_API_MS) : 1000;
app.use("/api", (req, res, next) => {
  const t0 = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    if (ms >= SLOW_API_MS) console.warn(`🐢 Slow API: ${req.method} ${req.originalUrl.split("?")[0]} took ${Math.round(ms)} ms (HTTP ${res.statusCode})`);
  });
  next();
});
app.use("/api", createRateLimiter({ max: RATE_LIMIT_PER_MINUTE }));
app.use("/api", originGuard);
app.use("/api/auth", require("./routes/auth.routes"));   // login, who am I, logout: the only routes without a session
app.use("/api", createRequireAuth(auth, { authDisabled: AUTH_DISABLED }), routes);
app.use("/api", apiNotFound);

// Production: serve the built frontend (run "npm run build" in frontend/ first).
// In development the Vite dev server serves the UI and proxies /api and /socket here.
if (fs.existsSync(FRONTEND_DIST)) {
  app.use(express.static(FRONTEND_DIST));
  // The UI is one page (index.html) that shows the screen of the address: /admin/dashboard, /admin/task, /login, ...
  // (the list is in config/routes.js). Those addresses get 200, so a reload or a bookmark opens the same screen;
  // any other address gets a real 404 status and the page it carries shows "Page not found".
  app.get("*", (req, res) => {
    res.set("Cache-Control", "no-cache"); // a new build must be picked up on the next visit
    res.status(isUiPath(req.path) ? 200 : 404).sendFile(path.join(FRONTEND_DIST, "index.html"));
  });
}

// last: any error becomes a JSON reply (no stack traces to the client)
app.use(errorHandler);

module.exports = app;
