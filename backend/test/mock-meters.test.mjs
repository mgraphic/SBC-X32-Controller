import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import osc from 'osc';
import { decodeMeters } from '../dist/meters.js';

test(
    'mock streams subscribed meter banks and reflects output mute',
    { timeout: 8000 },
    async (t) => {
        const preload = `import dgram from 'node:dgram';
const bind = dgram.Socket.prototype.bind;
dgram.Socket.prototype.bind = function(port, address, ...args) {
    if (port === 10023) {
        this.once('listening', () => process.send(this.address().port));
        return bind.call(this, 0, '127.0.0.1', ...args);
    }
    return bind.call(this, port, address, ...args);
};`;
        const mock = spawn(
            process.execPath,
            ['--import', 'data:text/javascript,' + encodeURIComponent(preload), 'dist/mock.js'],
            {
                cwd: new URL('..', import.meta.url),
                stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
            },
        );
        t.after(() => mock.kill());
        const [port] = await Promise.race([
            once(mock, 'message'),
            once(mock, 'exit').then(() => {
                throw new Error('Mock failed to start');
            }),
        ]);

        const udp = new osc.UDPPort({ localAddress: '127.0.0.1', localPort: 0, metadata: true });
        udp.open();
        await once(udp, 'ready');
        t.after(() => udp.close());
        const faders = ['channel-01', 'bus-01'].map((controlId) => ({
            controlId,
            displayName: controlId,
            max: 1,
            locked: false,
        }));
        const receive = (bank) =>
            new Promise((resolve) => {
                const handler = (message) => {
                    if (message.address !== bank) return;
                    udp.off('message', handler);
                    resolve(decodeMeters(bank, message.args[0].value, faders));
                };

                udp.on('message', handler);
            });
        const send = (address, args) => udp.send({ address, args }, '127.0.0.1', port);
        const inputs = receive('/meters/0');
        const outputs = receive('/meters/2');
        for (const bank of ['/meters/0', '/meters/2'])
            send('/meters', [
                { type: 's', value: bank },
                { type: 'i', value: 2 },
            ]);
        assert.ok((await inputs)['channel-01'] > 0);
        assert.ok((await outputs)['bus-01'] > 0);

        const muted = receive('/meters/2');
        send('/bus/01/mix/on', [{ type: 'i', value: 0 }]);
        assert.equal((await muted)['bus-01'], 0);
    },
);
