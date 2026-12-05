const UserPreference = require("../models/UserPreference");

// A theme id is a short slug such as "midnight-dark". The list of themes lives in the frontend (utils/themes.js),
// so the server only checks the shape; an id the UI does not know falls back to the default theme there.
const THEME_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// the user of this session (with AUTH_DISABLED=true there is no session: the same "dev" user /api/auth/me reports)
const usernameOf = (req) => (req.user && req.user.username) || "dev";

// GET /api/preferences  -> { theme }   (theme is null until the user has chosen one)
const getPreferences = async (req, res, next) => {
  try {
    const doc = await UserPreference.findOne({ username: usernameOf(req) }).lean();
    res.json({ theme: (doc && doc.theme) || null });
  } catch (err) {
    next(err);
  }
};

// PUT /api/preferences   Body: { theme }  -> { theme }
const setPreferences = async (req, res, next) => {
  const { theme } = req.body || {};
  if (typeof theme !== "string" || theme.length > 40 || !THEME_ID.test(theme)) {
    return res.status(400).json({ error: "Invalid theme" });
  }
  try {
    await UserPreference.findOneAndUpdate({ username: usernameOf(req) }, { $set: { theme } }, { upsert: true });
    res.json({ theme });
  } catch (err) {
    next(err);
  }
};

module.exports = { getPreferences, setPreferences, THEME_ID };
