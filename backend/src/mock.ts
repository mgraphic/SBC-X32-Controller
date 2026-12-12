import osc from 'osc';
import type { OscArgument } from 'osc';
import { catalog } from './catalog.js';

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

udp.open();
``;
