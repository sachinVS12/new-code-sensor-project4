const FeedData = require("../models/FeedData");
const Downlink = require("../models/Downlink");
const SensorData = require("../models/SensorData");

// Feed data, downlinks and saved uplinks point to a device by its DevEUI (see docs/API.md, "IDs").
// When a device is edited, they must follow it: otherwise changing the DevEUI would leave the device without its
// Frame Ports (the Queue could no longer send) and its Task / history rows would belong to a device that does not exist.
//   oldEui / newEui  DevEUI before / after the edit (stored lower case)
//   deviceName       name after the edit (feed data and downlinks keep a copy for display)
// Returns how many documents were moved.
async function followDeviceEdit({ oldEui, newEui, deviceName }) {
  const moved = { feedData: 0, downlinks: 0, sensorData: 0 };
  if (!oldEui || !newEui) return moved;
  const changedEui = String(oldEui).toLowerCase() !== String(newEui).toLowerCase();

  // rows left behind for that DevEUI by a device that no longer exists would clash with the moved ones (unique devEui + port)
  if (changedEui) await FeedData.deleteMany({ devEui: newEui });
  const feed = await FeedData.updateMany({ devEui: oldEui }, { $set: { devEui: newEui, deviceName } });
  moved.feedData = feed.modifiedCount || 0;
  if (!changedEui) return moved;   // same DevEUI: only the name copy needed refreshing, nothing else points elsewhere

  const down = await Downlink.updateMany({ devEui: oldEui }, { $set: { devEui: newEui, deviceName } });
  moved.downlinks = down.modifiedCount || 0;
  const uplinks = await SensorData.updateMany({ devEui: oldEui }, { $set: { devEui: newEui } });
  moved.sensorData = uplinks.modifiedCount || 0;
  return moved;
}

module.exports = { followDeviceEdit };
