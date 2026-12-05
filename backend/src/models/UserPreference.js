const mongoose = require("mongoose");

// Settings of one signed-in user, kept on the server so they follow the user to every browser and device.
// The colour theme chosen in Settings > Theme Customizer (the id of the theme, e.g. "midnight-dark"),
// and the Admin Profile of Settings > Admin Profile (name, e-mail, address, photo as a small data URL).
const userPreferenceSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  theme: { type: String, default: "" },
  fullName: { type: String, default: "" },
  email: { type: String, default: "" },
  addressLabel: { type: String, default: "" },
  address: { type: String, default: "" },
  photo: { type: String, default: "" },   // "data:image/png|jpeg|gif;base64,..." of at most 1 MB, or "" for the initials
}, { timestamps: true });

module.exports = mongoose.model("UserPreference", userPreferenceSchema);
