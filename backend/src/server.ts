import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import osc from 'osc';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { getCipherToken, getDecipherToken } from '@mgraphic/cipher-token';
import { dirname } from 'node:path';
import { isIP } from 'node:net';
import { catalog } from './catalog.js';
type Fader = {
    controlId: string;
    displayName: string;
    max: number;
    locked: boolean;
};
type Config = { host: string; port: number; faders: Fader[] };
const file = process.env.CONFIG_PATH || '../data/config.json';
mkdirSync(dirname(file), { recursive: true });
let config: Config = { host: '', port: 10023, faders: [] };
try {
    config = JSON.parse(readFileSync(file, 'utf8'));
} catch (e: any) {
    if (e.code !== 'ENOENT') throw e;
}
const secret = readFileSync(
    process.env.AUTH_SECRET_FILE || '/run/secrets/auth_secret',
    'utf8',
).trim();
const packageFile = new URL('../package.json', import.meta.url);
const keyOptions = { buffer: readFileSync(packageFile), text: secret };
const cipher = getCipherToken();
await cipher.keyFrom(keyOptions);
const decipher = getDecipherToken();
await decipher.keyFrom(keyOptions);
const credentialFile = dirname(file) + '/admin.token';
let credential: string;
try {
    credential = readFileSync(credentialFile, 'utf8');
} catch (e: any) {
    if (e.code !== 'ENOENT') throw e;
    const password = readFileSync(
        process.env.ADMIN_PASSWORD_FILE || '/run/secrets/admin_password',
        'utf8',
    );
    if (password.length < 4 || password.length > 256)
        throw new Error('Invalid bootstrap password length');
    const salt = randomBytes(32).toString('hex');
    credential = cipher.tokenize(
        JSON.stringify({
            salt,
            hash: scryptSync(password, salt, 64).toString('hex'),
        }),
    );
    writeFileSync(credentialFile + '.tmp', credential, { mode: 0o600 });
    renameSync(credentialFile + '.tmp', credentialFile);
}
const verifier = JSON.parse(decipher.untokenize(credential));
const salt: string = verifier.salt;
const hash = Buffer.from(verifier.hash, 'hex');
if (hash.length !== 64 || typeof salt !== 'string')
    throw new Error('Invalid credential');
const sessions = new Map<string, number>();
const attempts = new Map<string, { count: number; until: number }>();
const app = express();
app.use(express.json({ limit: '64kb' }));
const server = createServer(app);
const io = new Server(server, { maxHttpBufferSize: 16384 });
const udp = new osc.UDPPort({
    localAddress: '0.0.0.0',
    localPort: 0,
    metadata: true,
});
let ready = false,
    lastSeen = 0,
    connected = false;
const states = new Map<string, { value?: number; muted?: boolean }>();
const labels = new Map<string, string>();
function send(address: string, args: any[] = []) {
    if (ready && config.host)
        udp.send({ address, args }, config.host, config.port);
}
function status() {
    return { connected };
}
function snapshot() {
    return {
        config: config.faders,
        states: Object.fromEntries(states),
        connected,
    };
}
function publish() {
    io.emit('snapshot', snapshot());
}
function query() {
    for (const f of config.faders) {
        const c = catalog.find((c) => c.id === f.controlId)!;
        send(c.address + '/mix/fader');
        send(c.address + '/mix/on');
    }
}
function names() {
    for (const c of catalog)
        if (!c.id.startsWith('main')) send(c.address + '/config/name');
}
udp.on('ready', () => {
    ready = true;
});
udp.on('error', console.error);
udp.on('message', (m: any, _t: any, info: any) => {
    if (info.address !== config.host || info.port !== config.port) return;
    lastSeen = Date.now();
    const c = catalog.find((c) => m.address.startsWith(c.address + '/'));
    if (!c) return;
    const v = m.args?.[0]?.value;
    if (m.address.endsWith('/config/name') && typeof v === 'string') {
        labels.set(c.id, v);
        return;
    }
    if (!config.faders.some((f) => f.controlId === c.id)) return;
    const s = states.get(c.id) || {};
    if (
        m.address.endsWith('/mix/fader') &&
        typeof v === 'number' &&
        v >= 0 &&
        v <= 1
    )
        s.value = v;
    else if (m.address.endsWith('/mix/on') && (v === 0 || v === 1))
        s.muted = v === 0;
    else return;
    states.set(c.id, s);
    io.emit('state', { id: c.id, ...s });
});
udp.open();
const statusInterval = setInterval(() => {
    send('/info');
    const next = !!config.host && Date.now() - lastSeen < 7000;
    if (next !== connected) {
        connected = next;
        if (next) {
            send('/xremote');
            query();
            names();
        } else states.clear();
        publish();
    }
}, 1000);
const queryInterval = setInterval(() => {
    send('/xremote');
    query();
}, 4000);
function admin(req: any, res: any, next: any) {
    const token = req.headers.authorization?.replace(/^Bearer /, '');
    if (!token || (sessions.get(token) || 0) < Date.now())
        return res.sendStatus(401);
    next();
}
app.get('/api/health', (_q, r) => r.json(status()));
app.post('/api/auth/login', (q, r) => {
    const ip = q.ip || '';
    let a = attempts.get(ip);
    if (!a || a.until < Date.now()) {
        a = { count: 0, until: Date.now() + 60000 };
        attempts.set(ip, a);
    }
    if (++a.count > 5) return r.sendStatus(429);
    if (
        typeof q.body.password !== 'string' ||
        q.body.password.length > 256 ||
        !timingSafeEqual(hash, scryptSync(q.body.password, salt, 64))
    )
        return r.sendStatus(401);
    attempts.delete(ip);
    const token = randomBytes(32).toString('hex');
    sessions.set(token, Date.now() + 1800000);
    r.json({ token });
});
app.get('/api/admin/config', admin, (_q, r) => {
    names();
    r.json({
        config,
        catalog: catalog.map((c) => ({
            ...c,
            label: labels.get(c.id) || c.label,
        })),
    });
});
app.put('/api/admin/config', admin, (q, r) => {
    const b = q.body;
    if (
        !b ||
        typeof b.host !== 'string' ||
        (b.host !== '' && isIP(b.host) !== 4) ||
        !Number.isInteger(b.port) ||
        b.port < 1 ||
        b.port > 65535 ||
        !Array.isArray(b.faders) ||
        b.faders.length > 64
    )
        return r.sendStatus(400);
    const ids = new Set();
    for (const f of b.faders) {
        if (
            !f ||
            !catalog.some((c) => c.id === f.controlId) ||
            ids.has(f.controlId) ||
            typeof f.displayName !== 'string' ||
            !f.displayName.trim() ||
            f.displayName.length > 80 ||
            typeof f.max !== 'number' ||
            !Number.isFinite(f.max) ||
            f.max < 0 ||
            f.max > 1 ||
            typeof f.locked !== 'boolean'
        )
            return r.sendStatus(400);
        ids.add(f.controlId);
    }
    const next: Config = {
        host: b.host,
        port: b.port,
        faders: b.faders.map((f: Fader) => ({
            controlId: f.controlId,
            displayName: f.displayName.trim(),
            max: f.max,
            locked: f.locked,
        })),
    };
    try {
        writeFileSync(file + '.tmp', JSON.stringify(next, null, 2));
        renameSync(file + '.tmp', file);
    } catch {
        return r.sendStatus(500);
    }
    config = next;
    connected = false;
    lastSeen = 0;
    states.clear();
    labels.clear();
    publish();
    send('/info');
    r.json({ ok: true });
});
io.on('connection', (socket) => {
    socket.emit('snapshot', snapshot());
    let last = 0;
    socket.on('command', (p: any, ack: any) => {
        const reply = typeof ack === 'function' ? ack : () => {};
        if (!p || !connected) return reply(false);
        const f = config.faders.find((f) => f.controlId === p.id);
        const c = catalog.find((c) => c.id === p.id);
        if (!f || !c || f.locked) return reply(false);
        if (
            p.kind === 'fader' &&
            typeof p.value === 'number' &&
            Number.isFinite(p.value) &&
            p.value >= 0 &&
            p.value <= 1
        ) {
            if (Date.now() - last < 15) return reply(false);
            last = Date.now();
            send(c.address + '/mix/fader', [
                { type: 'f', value: Math.min(f.max, p.value) },
            ]);
            send(c.address + '/mix/fader');
        } else if (p.kind === 'mute' && typeof p.value === 'boolean') {
            send(c.address + '/mix/on', [
                { type: 'i', value: p.value ? 0 : 1 },
            ]);
            send(c.address + '/mix/on');
        } else return reply(false);
        reply(true);
    });
});
server.listen(3000, '0.0.0.0');

let shuttingDown = false;
function shutdown(signal: string) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down`);
    const timeout = setTimeout(() => {
        console.error('Shutdown timed out');
        process.exit(1);
    }, 8000);
    timeout.unref();
    clearInterval(statusInterval);
    clearInterval(queryInterval);
    if (ready) udp.close();
    else udp.once('ready', () => udp.close());
    io.close((error) => {
        if (error) {
            console.error('Failed to close server', error);
            process.exitCode = 1;
        }
    });
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
