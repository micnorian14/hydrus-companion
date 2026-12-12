// ESLint flat config for Hydrus Companion (Chromium MV3, no build step).
// Goal: catch real bugs (undefined names, duplicate keys, unreachable code,
// bad imports) without fighting the legacy code style.
import fs from 'node:fs';
import js from '@eslint/js';
import globals from 'globals';

// Everything common.js declares at top level is a shared global for the
// classic scripts that load it first (content script, popup/options/etc.).
// Parse the names straight from the file so this list never goes stale.
// The same goes for the small shared page scripts loaded before the page scripts.
const sharedScripts = ['common.js', 'ui-color-mode.js', 'hydrus-api-helpers.js', 'tag-autocomplete.js'];
const commonGlobals = Object.fromEntries(sharedScripts.flatMap(file =>
    [...fs.readFileSync(new URL('./' + file, import.meta.url), 'utf8')
        .matchAll(/^(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)]
        .map(m => [m[1], 'readonly'])
));

const bugRules = {
    'constructor-super': 'error',
    'for-direction': 'error',
    'getter-return': 'error',
    'no-async-promise-executor': 'error',
    'no-class-assign': 'error',
    'no-compare-neg-zero': 'error',
    'no-const-assign': 'error',
    'no-dupe-args': 'error',
    'no-dupe-class-members': 'error',
    'no-dupe-else-if': 'error',
    'no-dupe-keys': 'error',
    'no-duplicate-case': 'error',
    'no-func-assign': 'error',
    'no-import-assign': 'error',
    'no-invalid-regexp': 'error',
    'no-new-native-nonconstructor': 'error',
    'no-obj-calls': 'error',
    'no-redeclare': 'error',
    'no-self-assign': 'error',
    'no-setter-return': 'error',
    'no-this-before-super': 'error',
    'no-undef': 'error',
    'no-unreachable': 'error',
    'no-unsafe-finally': 'error',
    'no-unsafe-negation': 'error',
    'no-unsafe-optional-chaining': 'error',
    'use-isnan': 'error',
    'valid-typeof': 'error',
    'no-caller': 'error', // arguments.callee breaks in strict mode / ES modules
    'no-with': 'error',
    'no-unused-vars': 'off', // legacy code: too noisy to be useful right now
};

export default [
    {
        ignores: [
            'node_modules/**',
            'themes/**',
            '**/*.min.js',
            'pixi.min.js',
            'snowstorm.js', // third-party (Scott Schiller), vendored as-is
        ],
    },
    {
        // Classic scripts: content script and extension pages. They share the
        // globals from common.js (loaded first) and each other via <script> tags.
        files: ['*.js'],
        ignores: ['background.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'script',
            globals: {
                ...globals.browser,
                ...globals.webextensions,
                ...commonGlobals,
            },
        },
        rules: { ...bugRules, 'no-redeclare': ['error', { builtinGlobals: false }] },
    },
    {
        // MV3 service worker: native ES modules ("type": "module").
        files: ['background.js', 'bg/**/*.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {
                ...globals.serviceworker,
                ...globals.webextensions,
            },
        },
        rules: bugRules,
    },
    {
        files: ['tests/**/*.mjs', 'eslint.config.mjs'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: { ...globals.node },
        },
        rules: bugRules,
    },
];
