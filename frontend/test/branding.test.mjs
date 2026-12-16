import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

function runBranding(config) {
    const root = mkdtempSync(join(tmpdir(), 'x32-branding-test-'));

    try {
        cpSync(new URL('../src', import.meta.url), join(root, 'src'), { recursive: true });
        if (config !== undefined) writeFileSync(join(root, 'branding.local'), config);
        const result = spawnSync(
            process.execPath,
            [fileURLToPath(new URL('../branding.mjs', import.meta.url))],
            {
                cwd: root,
                encoding: 'utf8',
            },
        );

        return {
            result,
            header: readFileSync(join(root, 'src/branding.ts'), 'utf8'),
            html: readFileSync(join(root, 'src/index.html'), 'utf8'),
            manifest: JSON.parse(readFileSync(join(root, 'src/manifest.webmanifest'), 'utf8')),
        };
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
}

test('keeps the original defaults when names are absent or blank', () => {
    for (const config of [undefined, '\n\n\n\n']) {
        const { result, header, html, manifest } = runBranding(config);
        assert.equal(result.status, 0, result.stderr);
        assert.match(header, /SBC Mixer/);
        assert.match(html, /<title>SBC X32 Controller<\/title>/);
        assert.match(html, /content="X32 Controller"/);
        assert.equal(manifest.name, 'SBC X32 Controller');
        assert.equal(manifest.short_name, 'SBC Audio');
    }
});

test('preserves defaults for names left blank', () => {
    const { result, header, html, manifest } = runBranding('\nCustom title\n\n\n');
    assert.equal(result.status, 0, result.stderr);
    assert.match(header, /SBC Mixer/);
    assert.match(html, /<title>Custom title<\/title>/);
    assert.match(html, /content="X32 Controller"/);
    assert.equal(manifest.name, 'SBC X32 Controller');
    assert.equal(manifest.short_name, 'SBC Audio');
});

test('applies separate names safely to the header, title and manifest', () => {
    const { result, header, html, manifest } = runBranding(
        'Mix {{value}} "A"\nTitle </title><script>\nApp & Name\nShort "Name" & Co\n',
    );
    assert.equal(result.status, 0, result.stderr);
    assert.equal(header, 'export const appName = "Mix {{value}} \\"A\\"";\n');
    assert.match(html, /<title>Title &lt;\/title&gt;&lt;script&gt;<\/title>/);
    assert.match(html, /content="Short &quot;Name&quot; &amp; Co"/);
    assert.equal(manifest.name, 'App & Name');
    assert.equal(manifest.short_name, 'Short "Name" & Co');
});

test('rejects incomplete branding files', () => {
    const { result } = runBranding('Only one line\n');
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must contain four lines/);
});
