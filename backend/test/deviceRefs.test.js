// Feed data / downlinks / uplinks follow a device when its DevEUI is edited. Run: node test/deviceRefs.test.js
const Module = require('module'); const assert = require('assert');

const calls = [];
const model = (name) => ({
  updateMany: async (q, u) => { calls.push([name, 'updateMany', q, u]); return { modifiedCount: 2 }; },
  deleteMany: async (q) => { calls.push([name, 'deleteMany', q]); return { deletedCount: 0 }; },
});
const stubs = { '../models/FeedData': model('FeedData'), '../models/Downlink': model('Downlink'), '../models/SensorData': model('SensorData') };
const orig = Module._load;
Module._load = function (req, ...rest) { return stubs[req] || orig.call(this, req, ...rest); };
const { followDeviceEdit } = require('../src/services/deviceRefs.js');

(async () => {
  // DevEUI changed: all three collections move; leftovers of the new DevEUI are cleared first (unique devEui + port)
  let moved = await followDeviceEdit({ oldEui: 'aaaaaaaaaaaaaaaa', newEui: 'bbbbbbbbbbbbbbbb', deviceName: 'n' });
  assert.deepStrictEqual(moved, { feedData: 2, downlinks: 2, sensorData: 2 });
  assert.deepStrictEqual(calls.map((c) => c.slice(0, 2).join(':')), ['FeedData:deleteMany', 'FeedData:updateMany', 'Downlink:updateMany', 'SensorData:updateMany']);
  assert.deepStrictEqual(calls[0][2], { devEui: 'bbbbbbbbbbbbbbbb' });
  assert.deepStrictEqual(calls[1][2], { devEui: 'aaaaaaaaaaaaaaaa' });
  assert.deepStrictEqual(calls[1][3], { $set: { devEui: 'bbbbbbbbbbbbbbbb', deviceName: 'n' } });
  assert.deepStrictEqual(calls[3][3], { $set: { devEui: 'bbbbbbbbbbbbbbbb' } });   // uplinks keep the name they were saved with

  // same DevEUI (only the name changed): just the name copy of the feed data is refreshed
  calls.length = 0;
  moved = await followDeviceEdit({ oldEui: 'aaaaaaaaaaaaaaaa', newEui: 'AAAAAAAAAAAAAAAA', deviceName: 'n2' });
  assert.deepStrictEqual(calls.map((c) => c[0] + ':' + c[1]), ['FeedData:updateMany']);
  assert.deepStrictEqual(moved, { feedData: 2, downlinks: 0, sensorData: 0 });

  // nothing to do without both ids
  calls.length = 0;
  assert.deepStrictEqual(await followDeviceEdit({ oldEui: '', newEui: 'x', deviceName: 'n' }), { feedData: 0, downlinks: 0, sensorData: 0 });
  assert.strictEqual(calls.length, 0);
  console.log('deviceRefs: all checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
