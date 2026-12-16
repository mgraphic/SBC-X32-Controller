import { existsSync, readFileSync, writeFileSync } from 'node:fs';

if (existsSync('branding.local')) {
    const lines = readFileSync('branding.local', 'utf8').split('\n');

    if (lines.length !== 5 || lines[4] !== '') {
        throw new Error('branding.local must contain four lines ending with a newline');
    }

    const [header, title, name, shortName] = lines;
    const escapeHtml = (value) =>
        value
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;');

    const replaceRequired = (text, pattern, replacement) => {
        if (!pattern.test(text)) {
            throw new Error(`Could not find branding target: ${pattern}`);
        }

        return text.replace(pattern, () => replacement);
    };

    if (header) {
        writeFileSync('src/branding.ts', `export const appName = ${JSON.stringify(header)};\n`);
    }

    if (title || shortName) {
        const path = 'src/index.html';
        let html = readFileSync(path, 'utf8');

        if (title) {
            html = replaceRequired(
                html,
                /<title>[^<]*<\/title>/,
                `<title>${escapeHtml(title)}</title>`,
            );
        }

        if (shortName) {
            html = replaceRequired(
                html,
                /<meta name="apple-mobile-web-app-title" content="[^"]*" \/>/,
                `<meta name="apple-mobile-web-app-title" content="${escapeHtml(shortName)}" />`,
            );
        }

        writeFileSync(path, html);
    }

    if (name || shortName) {
        const path = 'src/manifest.webmanifest';
        const manifest = JSON.parse(readFileSync(path, 'utf8'));
        if (name) manifest.name = name;
        if (shortName) manifest.short_name = shortName;
        writeFileSync(path, `${JSON.stringify(manifest, null, 4)}\n`);
    }
}
