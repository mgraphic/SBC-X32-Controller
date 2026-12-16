import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    mkdtempSync,
    mkdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
    copyFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function fixture() {
    const root = mkdtempSync(join(tmpdir(), 'x32-deploy-test-'));
    for (const dir of ['scripts', 'bin', '.secrets', 'data']) {
        mkdirSync(join(root, dir));
    }
    copyFileSync(
        new URL('./deploy.sh', import.meta.url),
        join(root, 'scripts/deploy.sh'),
    );
    writeFileSync(join(root, '.secrets/admin-password'), 'test-password');
    writeFileSync(join(root, '.secrets/auth-secret'), 'test-secret');
    writeFileSync(
        join(root, 'bin/git'),
        '#!/bin/sh\nprintf "%s\\n" "$TEST_REVISION"\n',
        { mode: 0o755 },
    );
    writeFileSync(
        join(root, 'bin/docker'),
        `#!/bin/sh
state=absent
if [ -f data/admin.token ]; then state=present; fi
printf '%s|%s\\n' "$*" "$state" >> docker.log
if [ "$*" = "$FAIL_COMMAND" ]; then exit 1; fi
if [ "$*" = 'compose up -d --build --wait backend' ]; then
 printf regenerated > data/admin.token
fi
`,
        { mode: 0o755 },
    );
    return {
        root,
        run(revision, args = [], failCommand = '') {
            return spawnSync('bash', ['scripts/deploy.sh', ...args], {
                cwd: root,
                encoding: 'utf8',
                env: {
                    ...process.env,
                    PATH: `${join(root, 'bin')}:${process.env.PATH}`,
                    TEST_REVISION: revision,
                    FAIL_COMMAND: failCommand,
                },
            });
        },
        cleanup() {
            rmSync(root, { recursive: true, force: true });
        },
    };
}

test('regenerates an existing token on first deployment and after a revision change', () => {
    const f = fixture();
    try {
        writeFileSync(join(f.root, 'data/admin.token'), 'old');
        assert.equal(f.run('first').status, 0);
        assert.equal(
            readFileSync(join(f.root, 'data/admin.token'), 'utf8'),
            'regenerated',
        );
        assert.equal(
            readFileSync(join(f.root, '.secrets/deployed-revision'), 'utf8'),
            'first\n',
        );
        assert.deepEqual(
            readFileSync(join(f.root, 'docker.log'), 'utf8').trim().split('\n'),
            [
                'compose version|present',
                'compose stop backend|present',
                'compose up -d --build --wait backend|absent',
                'compose up -d --build|present',
            ],
        );

        writeFileSync(join(f.root, 'docker.log'), '');
        assert.equal(f.run('first').status, 0);
        assert.doesNotMatch(
            readFileSync(join(f.root, 'docker.log'), 'utf8'),
            /stop backend|--wait backend/,
        );

        writeFileSync(join(f.root, 'docker.log'), '');
        assert.equal(f.run('second', ['mock']).status, 0);
        assert.deepEqual(
            readFileSync(join(f.root, 'docker.log'), 'utf8').trim().split('\n'),
            [
                'compose version|present',
                'compose stop backend|present',
                'compose up -d --build --wait backend|absent',
                'compose up -d --build mock|present',
            ],
        );
        assert.equal(
            readFileSync(join(f.root, '.secrets/deployed-revision'), 'utf8'),
            'second\n',
        );
    } finally {
        f.cleanup();
    }
});

test('keeps the previous revision on failure and retries token regeneration', () => {
    const f = fixture();
    try {
        writeFileSync(join(f.root, '.secrets/deployed-revision'), 'first\n');
        writeFileSync(join(f.root, 'data/admin.token'), 'old');
        assert.notEqual(f.run('second', [], 'compose stop backend').status, 0);
        assert.equal(
            readFileSync(join(f.root, 'data/admin.token'), 'utf8'),
            'old',
        );
        assert.notEqual(
            f.run('second', [], 'compose up -d --build --wait backend').status,
            0,
        );
        assert.equal(
            readFileSync(join(f.root, '.secrets/deployed-revision'), 'utf8'),
            'first\n',
        );
        assert.equal(f.run('second').status, 0);
        assert.equal(
            readFileSync(join(f.root, 'data/admin.token'), 'utf8'),
            'regenerated',
        );
        assert.equal(
            readFileSync(join(f.root, '.secrets/deployed-revision'), 'utf8'),
            'second\n',
        );
    } finally {
        f.cleanup();
    }
});
