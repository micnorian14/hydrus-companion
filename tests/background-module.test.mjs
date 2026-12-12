// Loads the real MV3 service worker (background.js + bg/*.js) as native ES
// modules against a mocked chrome API. This proves the module graph links
// (no missing imports/exports), nothing calls importScripts(), nothing leaks
// into an undeclared global (ES modules are strict), and every top-level
// listener is registered synchronously while the module evaluates.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createChromeMock, trackProcessErrors, tick } from './helpers/chrome-mock.mjs';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const bgFiles = fs.readdirSync(new URL('bg/', root)).filter(f => f.endsWith('.js')).sort();

const chrome = createChromeMock({
    tabs: [{ id: 7, url: 'https://example.com/post/1', title: 'Example', active: true, index: 0, windowId: 1 }],
});
globalThis.chrome = chrome;
// Never touch the network (or a real Hydrus instance): every API call fails like Hydrus is not running.
const fetchCalls = [];
globalThis.fetch = async (url) => { fetchCalls.push(String(url)); throw new TypeError('fetch failed (mocked)'); };
const importScriptsCalls = [];
globalThis.importScripts = (...args) => { importScriptsCalls.push(args); throw new Error('importScripts() is not allowed in module service workers'); };

let processErrors;
const consoleErrors = [];
const realConsoleError = console.error;

const listenerCount = (event) => event.listeners.length;
let countsRightAfterImport;

before(async () => {
    processErrors = trackProcessErrors();
    console.error = (...args) => { consoleErrors.push(args); realConsoleError(...args); };
    await import('../background.js');
    // Snapshot before any timer/macrotask runs: these listeners were added
    // synchronously during module evaluation.
    countsRightAfterImport = {
        'contextMenus.onClicked': listenerCount(chrome.contextMenus.onClicked),
        'tabs.onActivated': listenerCount(chrome.tabs.onActivated),
        'tabs.onCreated': listenerCount(chrome.tabs.onCreated),
        'tabs.onUpdated': listenerCount(chrome.tabs.onUpdated),
        'tabs.onRemoved': listenerCount(chrome.tabs.onRemoved),
        'commands.onCommand': listenerCount(chrome.commands.onCommand),
        'runtime.onMessage': listenerCount(chrome.runtime.onMessage),
        'runtime.onInstalled': listenerCount(chrome.runtime.onInstalled),
        'runtime.onStartup': listenerCount(chrome.runtime.onStartup),
        'alarms.onAlarm': listenerCount(chrome.alarms.onAlarm),
    };
    await tick(20); // let the startup cookie check and alarm lookup finish
});

after(() => {
    console.error = realConsoleError;
    processErrors.stop();
});

describe('manifest', () => {
    test('background is a module service worker at background.js', () => {
        const manifest = JSON.parse(read('manifest.json'));
        assert.equal(manifest.manifest_version, 3);
        assert.deepEqual(manifest.background, { service_worker: 'background.js', type: 'module' });
        // the content script still loads common.js as a classic script
        assert.deepEqual(manifest.content_scripts[0].js, ['common.js', 'content.js']);
    });
});

describe('service worker module graph', () => {
    test('no importScripts() anywhere in the service worker', () => {
        assert.equal(importScriptsCalls.length, 0);
        for (const file of ['background.js', ...bgFiles.map(f => 'bg/' + f)]) {
            assert.doesNotMatch(read(file), /importScripts\s*\(/, file);
        }
    });

    test('every bg/ module imports cleanly and only via relative ES imports', async () => {
        assert.ok(bgFiles.length >= 10, 'bg/ modules present');
        for (const f of bgFiles) {
            const ns = await import('../bg/' + f);
            assert.ok(Object.keys(ns).length > 0, f + ' exports something');
            for (const m of read('bg/' + f).matchAll(/^import\s.*?from\s+'([^']+)'/gms)) {
                assert.match(m[1], /^\.\.?\/.*\.js$/, f + ' imports ' + m[1]);
            }
        }
    });

    test('loading the worker raised no errors', () => {
        assert.deepEqual(processErrors.errors, []);
        assert.deepEqual(consoleErrors, []);
    });

    test('top-level MV3 listeners are registered synchronously on load', () => {
        assert.deepEqual(countsRightAfterImport, {
            'contextMenus.onClicked': 1,
            'tabs.onActivated': 1,
            'tabs.onCreated': 1,
            'tabs.onUpdated': 2, // badge + pending Twibooru/kheina searches
            'tabs.onRemoved': 2, // badge + pending searches cleanup
            'commands.onCommand': 1,
            'runtime.onMessage': 1,
            'runtime.onInstalled': 1,
            'runtime.onStartup': 1,
            'alarms.onAlarm': 1,
        });
    });

    test('the cookie alarm is created when missing', () => {
        assert.ok(chrome.calls.some(c => c[0] === 'alarms.get' && c[1] === 'hc-cookie-alarm'));
        assert.ok(chrome.calls.some(c => c[0] === 'alarms.create' && c[1] === 'hc-cookie-alarm' && c[2].periodInMinutes === 5));
    });

    test('context menus are not rebuilt on a plain wake-up', () => {
        assert.equal(chrome.calls.filter(c => c[0] === 'contextMenus.create').length, 0);
    });
});

describe('dispatching events through the registered listeners', () => {
    test('onInstalled rebuilds the context menus from the default config', async () => {
        chrome.runtime.onInstalled.dispatch({ reason: 'update' });
        await tick(30);
        const removed = chrome.calls.filter(c => c[0] === 'contextMenus.removeAll').length;
        const created = chrome.calls.filter(c => c[0] === 'contextMenus.create');
        assert.equal(removed, 1);
        assert.ok(created.length > 5, 'default menu entries created');
        const ids = created.map(c => c[1].id);
        assert.equal(new Set(ids).size, ids.length, 'no duplicate menu ids');
    });

    test('a recreateMenus message is handled without claiming an async response', async () => {
        const before = chrome.calls.filter(c => c[0] === 'contextMenus.removeAll').length;
        const [ret] = chrome.runtime.onMessage.dispatch({ what: 'recreateMenus' }, {}, () => {});
        assert.notEqual(ret, true);
        await tick(30);
        assert.equal(chrome.calls.filter(c => c[0] === 'contextMenus.removeAll').length, before + 1);
    });

    test('tab, command, context menu and alarm events run without errors', async () => {
        chrome.tabs.onActivated.dispatch({ tabId: 7, windowId: 1 });
        chrome.tabs.onUpdated.dispatch(7, { status: 'complete' }, { id: 7, url: 'https://example.com/post/1', active: true });
        chrome.tabs.onRemoved.dispatch(99, { windowId: 1, isWindowClosing: false });
        chrome.commands.onCommand.dispatch('action-1');
        chrome.contextMenus.onClicked.dispatch({ menuItemId: 'does-not-exist', pageUrl: 'https://example.com/' }, { id: 7, url: 'https://example.com/', title: 'Example' });
        chrome.alarms.onAlarm.dispatch({ name: 'hc-cookie-alarm' });
        chrome.alarms.onAlarm.dispatch({ name: 'something-else' });
        await tick(50);
        assert.ok(fetchCalls.every(u => u.startsWith('http://127.0.0.1:')), 'only the (mocked) local APIs were called');
        assert.deepEqual(processErrors.errors, []);
        assert.deepEqual(consoleErrors, []);
    });

    test('a queued Twibooru search is sent to the tab once it finishes loading', async () => {
        const rs = await import('../bg/reverse-search.js');
        rs.start_philomena_search(42, 'https://img.example.com/1.png');
        await tick(5);
        assert.ok(chrome.storage.session.data.pendingTabSearch_42, 'mirrored to storage.session');
        chrome.tabs.onUpdated.dispatch(42, { status: 'loading' }, { id: 42 });
        await tick(5);
        assert.equal(chrome.calls.filter(c => c[0] === 'tabs.sendMessage' && c[1] === 42).length, 0);
        chrome.tabs.onUpdated.dispatch(42, { status: 'complete' }, { id: 42 });
        await tick(10);
        const sent = chrome.calls.filter(c => c[0] === 'tabs.sendMessage' && c[1] === 42);
        assert.equal(sent.length, 1);
        assert.deepEqual(sent[0][2], { what: 'doPhilomenaSearch', url: 'https://img.example.com/1.png' });
        assert.equal(chrome.storage.session.data.pendingTabSearch_42, undefined);
    });
});
