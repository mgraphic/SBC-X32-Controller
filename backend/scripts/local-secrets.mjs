import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateRandomString } from '@mgraphic/cipher-token';

const secretsDir = fileURLToPath(new URL('../../.secrets/', import.meta.url));
const files = [
    ['AUTH_SECRET_FILE', resolve(secretsDir, 'auth-secret')],
    ['ADMIN_PASSWORD_FILE', resolve(secretsDir, 'admin-password')],
];
const dataDir = resolve(dirname(process.env.CONFIG_PATH || '../data/config.json'));
const sharedCredentialFile = resolve(dataDir, 'admin.token');
const credentialFile = resolve(
    process.env.ADMIN_CREDENTIAL_FILE || resolve(dataDir, 'admin.local.token'),
);

process.env.ADMIN_CREDENTIAL_FILE = credentialFile;

function isFile(path) {
    try {
        if (!statSync(path).isFile()) {
            throw new Error(`Not a file: ${path}`);
        }

        return true;
    } catch (error) {
        if (error.code === 'ENOENT') {
            return false;
        }

        throw error;
    }
}

for (const [name, fallback] of files) {
    process.env[name] = resolve(process.env[name] || fallback);
}

const missing = files.filter(([name]) => !isFile(process.env[name]));

if (missing.length && (isFile(credentialFile) || isFile(sharedCredentialFile))) {
    throw new Error(
        'Cannot generate missing local secrets while an admin token exists. Restore the original secret files to preserve the admin login.',
    );
}

for (const [name] of missing) {
    const path = process.env[name];
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    writeFileSync(path, name === 'AUTH_SECRET_FILE' ? generateRandomString() : '0000', {
        flag: 'wx',
        mode: 0o600,
    });

    console.log(`Created ${name} at ${path}`);

    if (name === 'ADMIN_PASSWORD_FILE') {
        console.warn(
            'The default admin password 0000 is insecure; use it only for isolated testing.',
        );
    }
}
