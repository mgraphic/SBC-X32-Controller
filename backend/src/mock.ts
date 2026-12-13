import osc from 'osc';
import type { OscArgument } from 'osc';
import { catalog } from './catalog.js';
import { meterBanks, meterIndices } from './meters.js';
import type { MeterBank } from './meters.js';

const udp = new osc.UDPPort({
    localAddress: '0.0.0.0',
    localPort: 10023,
    metadata: true,
});
const values = new Map<string, OscArgument>();
const clients = new Map<
    string,
    { address: string; port: number; expires: number }
>();
const meterClients = new Map<
    string,
    {
        address: string;
        port: number;
        bank: MeterBank;
        expires: number;
    }
>();

for (const c of catalog) {
    values.set(c.address + '/mix/fader', { type: 'f', value: 0.75 });
    values.set(c.address + '/mix/on', { type: 'i', value: 1 });
    values.set(c.address + '/config/name', { type: 's', value: c.label });
}

udp.on('message', (m, _t, i) => {
    const send = (
        address: string,
        args: OscArgument[],
        target: { address: string; port: number } = i,
    ) => udp.send({ address, args }, target.address, target.port);

    if (m.address === '/xremote') {
        clients.set(i.address + ':' + i.port, {
            ...i,
            expires: Date.now() + 10000,
        });
        return;
    }

    if (m.address === '/info') {
        send('/info', [{ type: 's', value: 'Mock X32' }]);
        return;
    }

    if (m.address === '/meters') {
        const arg = m.args?.[0];
        const bank =
            arg && !Array.isArray(arg) && arg.type === 's'
                ? arg.value
                : undefined;
        if (bank === '/meters/0' || bank === '/meters/2') {
            meterClients.set(`${i.address}:${i.port}:${bank}`, {
                address: i.address,
                port: i.port,
                bank,
                expires: Date.now() + 10000,
            });
        }
        return;
    }

    const current = values.get(m.address);

    if (!current) {
        return;
    }

    if (m.args?.length) {
        values.set(m.address, m.args[0]);
        for (const c of clients.values())
            if (c.expires > Date.now()) send(m.address, m.args, c);
    } else {
        send(m.address, [current]);
    }
});

setInterval(() => {
    const now = Date.now();
    const blobs = new Map<MeterBank, Buffer>();

    for (const bank of meterBanks) {
        const count = bank === '/meters/0' ? 70 : 49;
        const blob = Buffer.alloc(4 + count * 4);

        blob.writeInt32LE(count, 0);

        for (const [index, c] of catalog.entries()) {
            const mapping = meterIndices(c.id);

            if (!mapping || mapping.bank !== bank) {
                continue;
            }

            const on = values.get(c.address + '/mix/on');
            const fader = values.get(c.address + '/mix/fader');
            const outputGain =
                bank === '/meters/2' &&
                on &&
                !Array.isArray(on) &&
                on.value === 0
                    ? 0
                    : bank === '/meters/2' &&
                        fader &&
                        !Array.isArray(fader) &&
                        typeof fader.value === 'number'
                      ? fader.value / 0.75
                      : 1;
            const db =
                -30 +
                18 * Math.sin(now / 1700 + index * 1.7) +
                12 * Math.random();

            for (const i of mapping.indices) {
                blob.writeFloatLE(
                    outputGain * 10 ** (db / 20) * (0.85 + Math.random() * 0.3),
                    4 + i * 4,
                );
            }
        }
        blobs.set(bank, blob);
    }
    for (const [key, client] of meterClients) {
        if (client.expires <= now) {
            meterClients.delete(key);
            continue;
        }

        udp.send(
            {
                address: client.bank,
                args: [{ type: 'b', value: blobs.get(client.bank) }],
            },
            client.address,
            client.port,
        );
    }
}, 100);

udp.on('ready', () => console.log('Mock mixer listening on UDP 10023'));
udp.on('error', console.error);
udp.open();
