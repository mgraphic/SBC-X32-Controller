import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
    {
        ignores: ['**/node_modules/**', '**/dist/**', '**/.angular/**', '.secrets/**', 'data/**'],
    },
    {
        files: ['**/*.{js,cjs,mjs,ts}'],
        extends: [js.configs.recommended],
    },
    {
        files: ['**/*.{js,mjs}'],
        languageOptions: {
            globals: globals.nodeBuiltin,
        },
    },
    {
        files: ['**/*.cjs'],
        languageOptions: {
            sourceType: 'commonjs',
            globals: globals.node,
        },
    },
    {
        files: ['**/*.ts'],
        extends: [tseslint.configs.recommended],
    },
    {
        files: ['**/*.{js,cjs,mjs,ts}'],
        languageOptions: {
            ecmaVersion: 'latest',
        },
        plugins: {
            '@stylistic': stylistic,
        },
        rules: {
            '@stylistic/lines-between-class-members': ['error', 'always'],
            '@stylistic/padding-line-between-statements': [
                'error',
                { blankLine: 'always', prev: '*', next: ['return', 'function', 'class'] },
                { blankLine: 'always', prev: ['function', 'class'], next: '*' },
                { blankLine: 'always', prev: 'block-like', next: '*' },
                { blankLine: 'always', prev: '*', next: 'block-like' },
            ],
        },
    },
    {
        files: ['**/*.ts'],
        rules: {
            '@typescript-eslint/explicit-member-accessibility': [
                'error',
                {
                    accessibility: 'explicit',
                    overrides: { constructors: 'no-public' },
                },
            ],
        },
    },
]);
