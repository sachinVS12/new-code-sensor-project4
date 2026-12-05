const mongoose = require("mongoose");

// One pending password reset (only the newest request is kept). The link token and the code are stored as hashes only.
const passwordResetSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },   // sha256 of the token in the e-mailed link
  expiresAt: { type: Date, required: true },                   // the link stops working; MongoDB deletes the record after this time
  codeHash: { type: String, default: "" },                     // hash of the current 6-digit code
  codeExpiresAt: { type: Date, default: null },
  codeSentAt: { type: Date, default: null },
  codesSent: { type: Number, default: 0 },
  attempts: { type: Number, default: 0 },                      // wrong codes entered
});
passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("PasswordReset", passwordResetSchema);
