import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    copyFileSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    statSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

function fixture(t) {
    const root = mkdtempSync(join(realpathSync(tmpdir()), 'x32-local-secrets-'));
    const backend = join(root, 'backend');
    const script = join(backend, 'scripts', 'local-secrets.mjs');
    mkdirSync(join(backend, 'scripts'), { recursive: true });
    copyFileSync(new URL('../scripts/local-secrets.mjs', import.meta.url), script);
    symlinkSync(
        fileURLToPath(new URL('../node_modules', import.meta.url)),
        join(backend, 'node_modules'),
        'junction',
    );
    t.after(() => rmSync(root, { recursive: true, force: true }));

    const env = { ...process.env };
    delete env.AUTH_SECRET_FILE;
    delete env.ADMIN_PASSWORD_FILE;
    delete env.CONFIG_PATH;
    delete env.ADMIN_CREDENTIAL_FILE;

    return {
        root,
        run(overrides = {}, imported = false) {
            const args = imported
                ? [
                      '--import',
                      script,
                      '-e',
                      'console.log(JSON.stringify([process.env.AUTH_SECRET_FILE, process.env.ADMIN_PASSWORD_FILE, process.env.ADMIN_CREDENTIAL_FILE]))',
                  ]
                : [script];

            return spawnSync(process.execPath, args, {
                cwd: backend,
                encoding: 'utf8',
                env: { ...env, ...overrides },
            });
        },
    };
}

test('creates private local secrets once and supplies their paths to the server', (t) => {
    const f = fixture(t);
    const secret = join(f.root, '.secrets', 'auth-secret');
    const password = join(f.root, '.secrets', 'admin-password');
    const first = f.run();
    assert.equal(first.status, 0, first.stderr);
    const values = [secret, password].map((path) => readFileSync(path, 'utf8'));

    assert.match(values[0], /^[a-f0-9]{64}$/);
    assert.equal(values[1], '0000');
    assert.match(first.stderr, /default admin password 0000 is insecure/);

    for (const path of [secret, password]) {
        if (process.platform !== 'win32') assert.equal(statSync(path).mode & 0o777, 0o600);
    }

    const second = f.run({}, true);
    assert.equal(second.status, 0, second.stderr);
    assert.deepEqual(JSON.parse(second.stdout), [
        secret,
        password,
        join(f.root, 'data', 'admin.local.token'),
    ]);
    assert.deepEqual(
        [secret, password].map((path) => readFileSync(path, 'utf8')),
        values,
    );
});

test('honors custom secret paths and preserves existing files', (t) => {
    const f = fixture(t);
    const secret = join(f.root, 'custom', 'secret');
    const password = join(f.root, 'custom', 'password');
    mkdirSync(join(f.root, 'custom'));
    writeFileSync(secret, 'existing-secret');

    const credential = join(f.root, 'custom', 'token');
    const result = f.run(
        {
            AUTH_SECRET_FILE: secret,
            ADMIN_PASSWORD_FILE: password,
            ADMIN_CREDENTIAL_FILE: credential,
        },
        true,
    );
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(secret, 'utf8'), 'existing-secret');
    assert.equal(readFileSync(password, 'utf8'), '0000');
    assert.ok(result.stdout.includes(JSON.stringify([secret, password, credential])));
});

test('preserves an existing password when generating a missing auth secret', (t) => {
    const f = fixture(t);
    const secret = join(f.root, '.secrets', 'auth-secret');
    const password = join(f.root, '.secrets', 'admin-password');
    mkdirSync(join(f.root, '.secrets'));
    writeFileSync(password, 'existing-password');

    const result = f.run();
    assert.equal(result.status, 0, result.stderr);
    assert.match(readFileSync(secret, 'utf8'), /^[a-f0-9]{64}$/);
    assert.equal(readFileSync(password, 'utf8'), 'existing-password');
    assert.doesNotMatch(result.stderr, /default admin password/);
});

test('does not replace missing secrets when an admin token exists', (t) => {
    const f = fixture(t);
    mkdirSync(join(f.root, 'data'));
    writeFileSync(join(f.root, 'data', 'admin.token'), 'existing-token');

    const result = f.run();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Restore the original secret files/);
    assert.throws(() => statSync(join(f.root, '.secrets')), { code: 'ENOENT' });
});
