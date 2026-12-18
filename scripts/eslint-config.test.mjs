import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';

const eslint = new ESLint();

test('recommended JavaScript rules catch undefined names while allowing Node globals', async () => {
    const [result] = await eslint.lintText('console.log(missingName);', {
        filePath: 'scripts/example.mjs',
    });

    assert.deepEqual(
        result.messages.map((message) => [message.ruleId, message.message]),
        [['no-undef', "'missingName' is not defined."]],
    );
});

test('recommended TypeScript rules apply without JavaScript no-undef false positives', async () => {
    const [result] = await eslint.lintText('export const value: any = 1;', {
        filePath: 'frontend/src/example.ts',
    });

    assert.deepEqual(
        result.messages.map((message) => message.ruleId),
        ['@typescript-eslint/no-explicit-any'],
    );
});

test('CommonJS files recognize their module globals', async () => {
    const [result] = await eslint.lintText("const fs = require('node:fs'); module.exports = fs;", {
        filePath: 'scripts/example.cjs',
    });

    assert.equal(result.errorCount, 0);
});
