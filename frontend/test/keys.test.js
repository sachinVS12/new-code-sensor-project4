// Generated EUIs and keys. Run: node test/keys.test.js
import assert from 'node:assert';
import { randomHex, generateEui, generateAppKey, isEui, isAppKey } from '../src/utils/keys.js';

const euis = new Set();
for (let i = 0; i < 200; i++) {
    const e = generateEui(); const k = generateAppKey();
    assert.match(e, /^[0-9a-f]{16}$/); assert.match(k, /^[0-9a-f]{32}$/);
    assert.ok(isEui(e) && isAppKey(k));
    euis.add(e);
}
assert.strictEqual(euis.size, 200, 'no repeats');
assert.strictEqual(randomHex(3).length, 6);
assert.ok(isEui(' 0011AABB44556677 ') && !isEui('0011') && !isEui('zz11223344556677') && !isEui(null));
assert.ok(isAppKey('0'.repeat(32)) && !isAppKey('0'.repeat(31)) && !isAppKey(''));
console.log('keys: all checks passed');
