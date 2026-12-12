// The MutationObserver-based scan scheduler from content.js (inline lookups /
// inline icons), run in jsdom: idle pages never rescan, open shadow roots are
// discovered and watched, and the extension's own DOM insertions don't loop.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extractDeclarations } from './helpers/extract.mjs';
import { tick } from './helpers/chrome-mock.mjs';

// Every top-level hc*/HC_* declaration of the observer section of content.js.
const observerSource = extractDeclarations('content.js', (name) => /^(hc|HC_)/.test(name));
const DEBOUNCE = 250;

let dom, win, doc, hc, runs;

beforeEach(() => {
    dom = new JSDOM('<!doctype html><html><head></head><body><div id="feed"></div></body></html>', { runScripts: 'outside-only' });
    win = dom.window;
    doc = win.document;
    win.chrome = { runtime: { id: 'hydrus-companion-test' } };
    win.do_inline_icons = () => {};
    win.process_lookup_queue = () => {};
    win.eval(observerSource + '\n;window.__hc = { hcRegisterScanTask, hcQueryAllDeep, hcRequestRescan, hcStopWatching, hcIsOwnNode, get observer() { return hcObserver; }, get shadowRootCount() { return hcShadowRoots.length; } };');
    hc = win.__hc;
    runs = 0;
    hc.hcRegisterScanTask(() => { runs++; });
});

afterEach(() => {
    hc.hcStopWatching();
    win.close();
});

const addTo = (parent, html) => {
    const t = doc.createElement('template');
    t.innerHTML = html;
    const node = t.content.firstElementChild;
    parent.appendChild(node);
    return node;
};

describe('content.js scan scheduler', () => {
    test('a registered task runs once immediately and an idle page never rescans', async () => {
        assert.equal(runs, 1);
        assert.ok(hc.observer, 'observer started');
        await tick(DEBOUNCE * 3);
        assert.equal(runs, 1);
    });

    test('new page content triggers one debounced rescan', async () => {
        const feed = doc.getElementById('feed');
        for (let i = 0; i < 20; i++) addTo(feed, '<a href="https://example.com/' + i + '">post</a>');
        await tick(50);
        assert.equal(runs, 1, 'still debouncing');
        await tick(DEBOUNCE + 100);
        assert.equal(runs, 2, 'a burst of insertions causes a single scan');
    });

    test('changing a link href triggers a rescan', async () => {
        const a = addTo(doc.getElementById('feed'), '<a href="https://example.com/1">x</a>');
        await tick(DEBOUNCE + 100);
        const before = runs;
        a.setAttribute('href', 'https://example.com/2');
        await tick(DEBOUNCE + 100);
        assert.equal(runs, before + 1);
    });

    test("the extension's own icons and markers do not trigger another scan", async () => {
        const feed = doc.getElementById('feed');
        addTo(feed, '<div class="hydrus-icon-container"><img src="x.png"></div>');
        addTo(feed, '<span class="hydrus-icon-wrapper"></span>');
        const own = addTo(feed, '<a data-hydrus-own="1" href="https://example.com/a">own</a>');
        own.setAttribute('href', 'https://example.com/b');
        own.setAttribute('style', 'outline: 2px solid green'); // not a watched attribute anyway
        await tick(DEBOUNCE * 2);
        assert.equal(runs, 1);
    });

    test('a page that keeps changing is still scanned at least every 1250 ms', async () => {
        const feed = doc.getElementById('feed');
        const timer = setInterval(() => addTo(feed, '<p>tick</p>'), 100);
        await tick(1500);
        clearInterval(timer);
        assert.ok(runs >= 2, 'max-wait forced a scan during continuous mutations (runs=' + runs + ')');
        await tick(DEBOUNCE + 100);
    });

    test('open shadow roots (nested too) are found, queried and observed', async () => {
        const host = doc.createElement('x-card');
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = '<a href="https://example.com/in-shadow">s</a><x-inner></x-inner>';
        const inner = shadow.querySelector('x-inner').attachShadow({ mode: 'open' });
        inner.innerHTML = '<img src="https://example.com/deep.png">';
        doc.getElementById('feed').appendChild(host);
        await tick(DEBOUNCE + 100);
        assert.equal(runs, 2);
        assert.equal(hc.shadowRootCount, 2);
        const hrefs = Array.from(hc.hcQueryAllDeep('a[href], img[src]'), e => e.getAttribute('href') || e.getAttribute('src'));
        assert.deepEqual(hrefs.sort(), ['https://example.com/deep.png', 'https://example.com/in-shadow']);

        // mutations inside a shadow tree are observed as well
        addTo(inner, '<a href="https://example.com/later">later</a>');
        await tick(DEBOUNCE + 100);
        assert.equal(runs, 3);
        assert.equal(hc.hcQueryAllDeep('a[href]').length, 2);
    });

    test('closed shadow roots and detached hosts are ignored', async () => {
        const closedHost = doc.createElement('x-closed');
        closedHost.attachShadow({ mode: 'closed' }).innerHTML = '<a href="https://example.com/hidden">h</a>';
        const openHost = doc.createElement('x-open');
        openHost.attachShadow({ mode: 'open' }).innerHTML = '<a href="https://example.com/open">o</a>';
        doc.body.append(closedHost, openHost);
        await tick(DEBOUNCE + 100);
        assert.equal(hc.hcQueryAllDeep('a[href]').length, 1);
        openHost.remove();
        assert.equal(hc.hcQueryAllDeep('a[href]').length, 0, 'roots of removed hosts are pruned');
    });

    test('hcRequestRescan() runs the tasks again without waiting for the debounce', async () => {
        hc.hcRequestRescan();
        await tick(20);
        assert.equal(runs, 2);
    });

    test('an orphaned content script (extension reloaded) stops watching', async () => {
        win.chrome.runtime.id = undefined;
        addTo(doc.getElementById('feed'), '<a href="https://example.com/x">x</a>');
        await tick(DEBOUNCE + 100);
        assert.equal(runs, 1);
        assert.equal(hc.observer, null);
    });
});
