import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

test(
    'local server creates its own token without changing the shared token',
    { timeout: 10000 },
    async (t) => {
        const dir = mkdtempSync(join(tmpdir(), 'x32-local-auth-'));
        const sharedToken = join(dir, 'admin.token');
        const localToken = join(dir, 'admin.local.token');
        const secret = join(dir, 'secret');
        const password = join(dir, 'password');
        writeFileSync(sharedToken, 'existing-docker-token');
        writeFileSync(secret, 'test-secret');
        writeFileSync(password, 'test-password');
        let server;
        t.after(async () => {
            if (server && server.exitCode === null && server.signalCode === null) {
                const exited = once(server, 'exit');
                server.kill();
                await exited;
            }

            rmSync(dir, { recursive: true, force: true });
        });

        const probe = createServer();
        await new Promise((resolve, reject) =>
            probe.once('error', reject).listen(0, '127.0.0.1', resolve),
        );
        const port = probe.address().port;
        await new Promise((resolve) => probe.close(resolve));

        const preload = `import net from 'node:net';
const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function(port, ...args) {
    return port === 3000
        ? listen.call(this, ${port}, '127.0.0.1', ...args.slice(1))
        : listen.call(this, port, ...args);
};`;
        const env = {
            ...process.env,
            CONFIG_PATH: join(dir, 'config.json'),
            AUTH_SECRET_FILE: secret,
            ADMIN_PASSWORD_FILE: password,
        };
        delete env.ADMIN_CREDENTIAL_FILE;

        server = spawn(
            process.execPath,
            [
                '--import',
                'data:text/javascript,' + encodeURIComponent(preload),
                '--import',
                './scripts/local-secrets.mjs',
                'dist/server.js',
            ],
            { cwd: new URL('..', import.meta.url), env, stdio: ['ignore', 'ignore', 'pipe'] },
        );
        let errors = '';
        server.stderr.on('data', (data) => (errors += data));

        let response;

        for (let attempt = 0; attempt < 50; attempt++) {
            assert.equal(server.exitCode, null, errors);

            try {
                response = await fetch(`http://127.0.0.1:${port}/api/health`);
                break;
            } catch (error) {
                if (error.cause?.code !== 'ECONNREFUSED') throw error;
                await delay(50);
            }
        }

        assert.equal(response?.status, 200, errors);
        const login = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ password: 'test-password' }),
        });
        assert.equal(login.status, 200);
        assert.equal(readFileSync(sharedToken, 'utf8'), 'existing-docker-token');
        assert.ok(readFileSync(localToken, 'utf8').length > 0);
    },
);
