const { auth, AUTH_DISABLED } = require("../services/auth.instance");

const isSecure = (req) => req.secure || req.headers["x-forwarded-proto"] === "https" || process.env.COOKIE_SECURE === "true";

// POST /api/auth/login   Body: { username, password }
const login = (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
    return res.status(400).json({ error: "Enter your username and password" });
  }
  if (username.length > 200 || password.length > 1000) return res.status(400).json({ error: "Username or password is too long" });

  if (!AUTH_DISABLED && !auth.checkCredentials(username, password)) {
    console.warn(`⚠️  Failed login for "${username.slice(0, 50).replace(/[^\w.@-]/g, "?")}" from ${req.ip}`);
    return res.status(401).json({ error: "Invalid username or password" });
  }
  res.setHeader("Set-Cookie", auth.sessionCookie(auth.createToken(username), { secure: isSecure(req) }));
  res.json({ user: { username } });
};

// GET /api/auth/me  -> the logged in user, or 401
const me = (req, res) => {
  if (AUTH_DISABLED) return res.json({ user: { username: "dev" }, authDisabled: true });
  const session = auth.sessionFromHeaders(req.headers);
  if (!session) return res.status(401).json({ error: "Not logged in" });
  res.json({ user: { username: session.username } });
};

// POST /api/auth/logout
const logout = (req, res) => {
  res.setHeader("Set-Cookie", auth.clearCookie({ secure: isSecure(req) }));
  res.json({ message: "Logged out" });
};

// ── Forgot password (link by email, then a code by email) ──
// The service is loaded when first used, so login keeps working even if mail settings are missing.
const resetService = () => require("../services/passwordReset.instance");
const sendReset = (res, err) => {
  if (err && err.status) return res.status(err.status).json({ error: err.message });
  console.error("❌ Forgot password error:", err && err.message);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};

// POST /api/auth/forgot   Body: { identifier }  (username or email) -> always the same answer
const forgotPassword = async (req, res) => {
  if (AUTH_DISABLED) return res.status(400).json({ error: "Login is turned off (AUTH_DISABLED=true)" });
  try {
    await resetService().requestLink((req.body || {}).identifier);
    res.json({ message: "If that account exists, a reset link was sent to its email address." });
  } catch (err) {
    sendReset(res, err);
  }
};

// POST /api/auth/reset/code   Body: { token } -> emails the 6-digit code
const resetSendCode = async (req, res) => {
  if (AUTH_DISABLED) return res.status(400).json({ error: "Login is turned off (AUTH_DISABLED=true)" });
  try {
    res.json(await resetService().sendCode((req.body || {}).token));
  } catch (err) {
    sendReset(res, err);
  }
};

// POST /api/auth/reset   Body: { token, code, password }
const resetPassword = async (req, res) => {
  if (AUTH_DISABLED) return res.status(400).json({ error: "Login is turned off (AUTH_DISABLED=true)" });
  try {
    const { token, code, password } = req.body || {};
    await resetService().confirm({ token, code, password });
    res.json({ message: "Password changed. You can sign in now." });
  } catch (err) {
    sendReset(res, err);
  }
};

module.exports = { login, me, logout, forgotPassword, resetSendCode, resetPassword };
