const mongoose = require("mongoose");

// The password chosen through "Forgot password". It replaces ADMIN_PASSWORD / ADMIN_PASSWORD_HASH from .env,
// which cannot be rewritten by the server. Only the hash is stored.
const credentialSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: "admin" },
  passwordHash: { type: String, required: true },
  changedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Credential", credentialSchema);
