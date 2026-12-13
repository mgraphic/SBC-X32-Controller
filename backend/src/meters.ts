import type { Fader } from '../../shared/models.js';

export type MeterBank = '/meters/0' | '/meters/2';

export const meterBanks: MeterBank[] = ['/meters/0', '/meters/2'];

export function meterIndices(
    id: string,
): { bank: MeterBank; indices: number[] } | undefined {
    const match = /^(channel|aux|bus|matrix)-(\d{2})$/.exec(id);

    if (match) {
        const n = Number(match[2]) - 1;
        if (match[1] === 'channel' && n >= 0 && n < 32) {
            return { bank: '/meters/0', indices: [n] };
        }

        if (match[1] === 'aux' && n >= 0 && n < 8) {
            return { bank: '/meters/0', indices: [32 + n] };
        }

        if (match[1] === 'bus' && n >= 0 && n < 16) {
            return { bank: '/meters/2', indices: [n] };
        }

        if (match[1] === 'matrix' && n >= 0 && n < 6) {
            return { bank: '/meters/2', indices: [16 + n] };
        }
    }

    if (id === 'main-st') {
        return { bank: '/meters/2', indices: [22, 23] };
    }

    if (id === 'main-m') {
        return { bank: '/meters/2', indices: [24] };
    }

    return undefined;
}

export function decodeMeters(
    bank: MeterBank,
    blob: unknown,
    faders: Fader[],
): Record<string, number | null> | undefined {
    if (!(blob instanceof Uint8Array) || blob.byteLength < 4) {
        return undefined;
    }

    const data = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
    const count = data.getInt32(0, true);
    const expected = bank === '/meters/0' ? 70 : 49;

    if (count !== expected || blob.byteLength !== 4 + count * 4) {
        return undefined;
    }

    const result: Record<string, number | null> = {};

    for (const fader of faders) {
        const mapping = meterIndices(fader.controlId);

        if (!mapping || mapping.bank !== bank) {
            continue;
        }

        const values = mapping.indices.map((i) =>
            data.getFloat32(4 + i * 4, true),
        );

        result[fader.controlId] = values.every(
            (v) => Number.isFinite(v) && v >= 0,
        )
            ? Math.max(...values)
            : null;
    }

    return result;
}
