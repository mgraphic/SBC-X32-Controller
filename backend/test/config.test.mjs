import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function startWithConfig(config) {
    const directory = mkdtempSync(join(tmpdir(), 'x32-config-test-'));

    try {
        const path = join(directory, 'config.json');
        writeFileSync(path, JSON.stringify(config));

        return spawnSync(process.execPath, ['dist/server.js'], {
            cwd: new URL('..', import.meta.url),
            encoding: 'utf8',
            env: {
                ...process.env,
                CONFIG_PATH: path,
                AUTH_SECRET_FILE: join(directory, 'missing-secret'),
            },
        });
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}

test('rejects malformed saved configuration before starting', () => {
    for (const config of [
        { host: 7, port: 10023, faders: [] },
        { host: '', port: 10023, faders: [{ controlId: 'channel-01' }] },
        { host: '', port: 10023, faders: [], softUnitySnap: 'true' },
    ]) {
        const result = startWithConfig(config);
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /Invalid saved configuration/);
    }
});

test('accepts a saved configuration with the expected shape', () => {
    const result = startWithConfig({
        host: '',
        port: 10023,
        faders: [{ controlId: 'channel-01', displayName: 'Test', max: 1, locked: false }],
        softUnitySnap: true,
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /missing-secret/);
    assert.doesNotMatch(result.stderr, /Invalid saved configuration/);
});

test('accepts a saved configuration without the optional snap setting', () => {
    const result = startWithConfig({
        host: '',
        port: 10023,
        faders: [],
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /missing-secret/);
    assert.doesNotMatch(result.stderr, /Invalid saved configuration/);
});
