const http = require("http");
const { PORT, BROWSER_LOG_STREAM, SENSOR_DATA_RETENTION_DAYS, AUTH_DISABLED } = require("./config/env");        // loads .env and validates it first
const app = require("./app");
const { connectDB } = require("./config/db");
const Node = require("./models/Node");
const { deviceNames } = require("./services/deviceRegistry");
const { migrateNodeReferences, ensureSensorDataRetention } = require("./services/migrations");
const { initWebSocket, hookConsoleToWebSocket } = require("./services/websocket.service");
const { connectMqtt, disconnectMqtt, subscribeTopic } = require("./services/mqtt.service");

const server = http.createServer(app);

// Load device names from MongoDB on startup and subscribe to each device's topic
async function loadDeviceNames() {
  try {
    const nodes = await Node.find({});
    nodes.forEach((node) => {
      deviceNames[node.devEui.toLowerCase()] = node.deviceName;
      subscribeTopic(node.mqttTopic);
    });
    console.log(`📋 Loaded ${Object.keys(deviceNames).length} device names from database`);
  } catch (err) {
    console.error("❌ Error loading device names:", err.message);
  }
}

async function start() {
  initWebSocket(server);
  if (BROWSER_LOG_STREAM) hookConsoleToWebSocket(); // off by default: server logs (payloads, device info) must not go to every browser
  connectMqtt();
  await connectDB();
  try {
    await migrateNodeReferences();
    await ensureSensorDataRetention(SENSOR_DATA_RETENTION_DAYS);
  } catch (err) {
    console.error("❌ Migration error:", err.message);
  }
  try {
    if (!AUTH_DISABLED) await require("./services/passwordReset.instance").loadOverride();   // password set through Forgot password
  } catch (err) {
    console.error("❌ Could not load the saved password:", err.message);
  }
  await loadDeviceNames();

  server.on("error", (err) => {
    console.error(err.code === "EADDRINUSE" ? `❌ Port ${PORT} is already in use. Stop the other program or set PORT in .env.` : `❌ Server error: ${err.message}`);
    process.exit(1);
  });
  server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    require("./services/chirpstack.service").warmLists();   // applications and device profiles are loaded before anybody opens a screen
  });
}

// ─── Graceful shutdown ───────────────────────────────────
const shutdown = () => {
  console.log("\n🛑 Shutting down...");
  // open browser WebSockets keep server.close() waiting, so leave after 3 seconds whatever happens
  setTimeout(() => process.exit(0), 3000).unref();
  disconnectMqtt(() => {
    server.close(() => process.exit(0));
  });
};
process.on("unhandledRejection", (err) => console.error("❌ Unhandled rejection:", err && err.message ? err.message : err));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start();
