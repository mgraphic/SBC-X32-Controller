import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeMeters, meterIndices } from '../dist/meters.js';

const faders = [
    'channel-01',
    'channel-32',
    'aux-08',
    'bus-16',
    'matrix-06',
    'main-st',
    'main-m',
].map((controlId) => ({ controlId, displayName: controlId, max: 1, locked: false }));

function blob(count, values) {
    const data = Buffer.alloc(4 + count * 4);
    data.writeInt32LE(count);
    for (const [index, value] of values) data.writeFloatLE(value, 4 + index * 4);

    return data;
}

test('decodes input and output meter banks, including the louder stereo side', () => {
    const inputs = decodeMeters(
        '/meters/0',
        blob(70, [
            [0, 0.5],
            [31, 0.25],
            [39, 2],
        ]),
        faders,
    );
    assert.deepEqual(inputs, { 'channel-01': 0.5, 'channel-32': 0.25, 'aux-08': 2 });
    const outputs = decodeMeters(
        '/meters/2',
        blob(49, [
            [15, 0.5],
            [21, 0.25],
            [22, 0.125],
            [23, 0.75],
            [24, 1],
        ]),
        faders,
    );
    assert.deepEqual(outputs, {
        'bus-16': 0.5,
        'matrix-06': 0.25,
        'main-st': 0.75,
        'main-m': 1,
    });
    assert.equal(meterIndices('channel-33'), undefined);
});

test('rejects malformed blobs and marks invalid levels unavailable', () => {
    assert.equal(decodeMeters('/meters/0', Buffer.alloc(3), faders), undefined);
    assert.equal(decodeMeters('/meters/2', blob(48, []), faders), undefined);
    assert.equal(decodeMeters('/meters/2', blob(49, []).subarray(0, 20), faders), undefined);
    const result = decodeMeters(
        '/meters/2',
        blob(49, [
            [22, NaN],
            [24, -1],
        ]),
        faders,
    );
    assert.equal(result['main-st'], null);
    assert.equal(result['main-m'], null);
});
