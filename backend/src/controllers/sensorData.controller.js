const SensorData = require("../models/SensorData");

// Latest uplink per device (used to fill the tabular view on page load)
const getLatest = async (req, res) => {
  try {
    // One indexed lookup per device (index devEui + timestamp): the newest uplink that is not a "partial" dataset
    // (a saved partial is a summary of earlier chunks, with no RSSI / SNR of its own).
    // This replaced a pipeline that read, sorted and grouped EVERY saved uplink on each page load.
    const euis = await SensorData.distinct("devEui");
    const out = [];
    for (let i = 0; i < euis.length; i += 20) {   // 20 at a time: never a burst of thousands of queries
      const docs = await Promise.all(
        euis.slice(i, i + 20).map((devEui) =>
          SensorData.findOne({ devEui, "decodedPayload.kind": { $ne: "partial" } }).sort({ timestamp: -1 }).lean()
        )
      );
      for (const d of docs) if (d) out.push(d);
    }
    res.json(out);
  } catch (err) {
    console.error("❌ Error fetching latest data:", err.message);
    res.status(500).json({ error: "Failed to fetch latest data" });
  }
};

module.exports = { getLatest };
