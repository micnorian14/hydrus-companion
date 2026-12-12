// Dark-by-default color mode (ui-color-mode.js, ui-theme.css), the popup layout
// fixes, and the tag autocomplete widget (tag-autocomplete.js), run in jsdom.
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { createChromeMock, tick } from './helpers/chrome-mock.mjs';
import { readRepoFile, repoFile } from './helpers/extract.mjs';

globalThis.chrome = createChromeMock();
const common = await import('../bg/common.js');

const colorModeSource = readRepoFile('ui-color-mode.js');
const autocompleteSource = readRepoFile('tag-autocomplete.js');
const PAGES = ['popup.html', 'options.html', 'utilities.html',
    ...fs.readdirSync(repoFile('')).filter(f => /^help_.*\.html$/.test(f))];

let dom;
afterEach(() => { if (dom) dom.window.close(); dom = null; });

function makeDom(html = '<!doctype html><html><head><meta name="color-scheme" content="dark"></head><body></body></html>') {
    dom = new JSDOM(html, { url: 'https://hydrus-companion.test/popup.html' /* jsdom needs a non-opaque origin for localStorage */, runScripts: 'outside-only' });
    return dom.window;
}

describe('color mode (dark by default, optional light)', () => {
    test('the stored default is dark', () => {
        assert.equal(common.DEFAULT_UI_COLOR_MODE, 'dark');
    });

    test('with nothing cached, pages start dark (attribute + meta)', () => {
        const win = makeDom();
        win.eval(colorModeSource);
        assert.equal(win.document.documentElement.getAttribute('data-color-scheme'), 'dark');
        assert.equal(win.document.querySelector('meta[name="color-scheme"]').content, 'dark');
    });

    test('a cached Light choice is applied before anything paints', () => {
        const win = makeDom();
        win.localStorage.setItem('hcUIColorMode', 'light');
        win.eval(colorModeSource);
        assert.equal(win.document.documentElement.getAttribute('data-color-scheme'), 'light');
        assert.equal(win.document.querySelector('meta[name="color-scheme"]').content, 'light');
    });

    test('switching to Light and back updates the page, the meta tag and the cache', () => {
        const win = makeDom('<!doctype html><html><head></head><body></body></html>');
        win.eval(colorModeSource);
        assert.equal(win.eval('hcApplyUiColorMode("light", document, hcLocalStorage())'), 'light');
        assert.equal(win.document.documentElement.getAttribute('data-color-scheme'), 'light');
        assert.equal(win.document.querySelectorAll('meta[name="color-scheme"]').length, 1, 'meta created once');
        assert.equal(win.document.querySelector('meta[name="color-scheme"]').content, 'light');
        assert.equal(win.localStorage.getItem('hcUIColorMode'), 'light');
        win.eval('hcApplyUiColorMode("dark", document, hcLocalStorage())');
        assert.equal(win.document.documentElement.getAttribute('data-color-scheme'), 'dark');
        assert.equal(win.document.querySelector('meta[name="color-scheme"]').content, 'dark');
        assert.equal(win.localStorage.getItem('hcUIColorMode'), 'dark');
    });

    test('unknown values fall back to dark; artwork themes keep their light base', () => {
        const win = makeDom();
        win.eval(colorModeSource);
        const norm = win.eval('hcNormalizeUiColorMode');
        assert.equal(norm(undefined), 'dark');
        assert.equal(norm(''), 'dark');
        assert.equal(norm('Light'), 'dark');
        assert.equal(norm('light'), 'light');
        const eff = win.eval('hcEffectiveUiColorMode');
        assert.equal(eff('dark', 'default'), 'dark');
        assert.equal(eff('light', 'default'), 'light');
        assert.equal(eff('light', 'night'), 'light');
        assert.equal(eff(undefined, 'night'), 'dark');
        assert.equal(eff('light', 'l337 h4x0r'), 'dark');
        assert.equal(eff('dark', 'sandy'), 'light');
    });

    test('ui-theme.css defaults :root to the dark palette and has a light override', () => {
        const css = readRepoFile('ui-theme.css');
        const root = css.match(/:root\s*\{([^}]*)\}/)[1];
        assert.match(root, /color-scheme:\s*dark;/);
        assert.match(root, /--hc-page-bg:/);
        const light = css.match(/:root\[data-color-scheme="light"\]\s*\{([^}]*)\}/)[1];
        assert.match(light, /color-scheme:\s*light;/);
        assert.match(light, /--hc-page-bg:/);
    });

    test('every page declares dark color-scheme and loads the color mode script before its stylesheets', () => {
        assert.ok(PAGES.length >= 8);
        for (const page of PAGES) {
            const head = readRepoFile(page).split('</head>')[0];
            assert.match(head, /<meta name="color-scheme" content="dark">/, page);
            const script = head.indexOf('<script src="ui-color-mode.js">');
            const theme = head.indexOf('href="ui-theme.css"');
            assert.ok(script > 0, page + ' loads ui-color-mode.js in <head>');
            assert.ok(theme > script, page + ' loads ui-theme.css after it');
            assert.ok(head.indexOf('href="global.css"') > script, page);
        }
    });

    test('options offer Dark (default) and Light and save/export the choice', () => {
        const html = readRepoFile('options.html');
        assert.match(html, /<select id="UIColorMode">\s*<option value="dark">Dark \(default\)<\/option>\s*<option value="light">Light<\/option>/);
        const js = readRepoFile('options.js');
        assert.match(js, /UIColorMode: DEFAULT_UI_COLOR_MODE/, 'in the defaults used by restore/export/reset');
        assert.match(js, /UIColorMode: hcNormalizeUiColorMode\(document\.getElementById\('UIColorMode'\)\.value\)/, 'saved');
        assert.match(readRepoFile('theming.js'), /hcApplyUiColorMode\(hcEffectiveUiColorMode\(items\.UIColorMode, theme\)/);
    });
});

describe('popup layout', () => {
    test('buttons size to their text (no fixed height), so two-line labels are not clipped', () => {
        const css = readRepoFile('popup.css');
        const buttonRules = [...css.matchAll(/(^|\n)([^{}\n]*button[^{}\n]*)\{([^}]*)\}/g)];
        assert.ok(buttonRules.length > 0);
        for (const [, , selector, body] of buttonRules) {
            if (/:(before|after)/.test(selector)) continue; // the 2px hover underline
            const heights = [...body.matchAll(/(?:^|[\s;])height:\s*([^;]+);/g)].map(m => m[1].trim());
            for (const h of heights) assert.equal(h, 'auto', selector.trim() + ' must not fix the height');
        }
        assert.match(css, /min-height:/);
        assert.doesNotMatch(readRepoFile('popup.js'), /height:\s*40px/);
        assert.doesNotMatch(readRepoFile('popup.html'), /<style>/, 'styles live in popup.css / ui-theme.css');
    });
});

describe('tag autocomplete', () => {
    function setup(fetchTags, value = '') {
        const win = makeDom('<!doctype html><html><head></head><body><label>Tags <input id="t" type="text"></label><button id="other">x</button></body></html>');
        win.eval(autocompleteSource);
        const input = win.document.getElementById('t');
        input.value = value;
        const ac = win.eval('hcAttachTagAutocomplete')(input, { fetchTags, delay: 5 });
        input.focus();
        return { win, input, ac };
    }
    const type = async (win, input, value) => {
        input.value = value;
        input.setSelectionRange(value.length, value.length);
        input.dispatchEvent(new win.Event('input', { bubbles: true }));
        await tick(30);
    };
    const key = (win, input, k) => input.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const TAGS = [{ value: 'series:kim possible', count: 1234 }, { value: 'kimchee', count: 2 }];

    test('token helpers work on the tag under the caret', () => {
        const win = makeDom();
        win.eval(autocompleteSource);
        const token = win.eval('hcAutocompleteCurrentToken');
        assert.equal(token('a, b, ki', 8).text, 'ki');
        assert.equal(token('a, ki, c', 5).text, 'ki');
        assert.equal(token('ki').text, 'ki');
        const replace = win.eval('hcAutocompleteReplaceToken');
        assert.equal(JSON.stringify(replace('a, ki', 5, 'kimchee')), JSON.stringify({ value: 'a, kimchee', caret: 10 }));
        assert.equal(replace('a, ki, c', 5, 'kimchee').value, 'a, kimchee, c');
        assert.equal(replace('ki', 2, 'series:kim possible').value, 'series:kim possible');
    });

    test('debounced lookup shows tags with counts; Up/Down/Enter picks one', async () => {
        const queries = [];
        const { win, input, ac } = setup(async (q) => { queries.push(q); return TAGS; });
        input.value = 'k';
        input.dispatchEvent(new win.Event('input'));
        await type(win, input, 'a, ki');
        assert.deepEqual(queries, ['ki'], 'only the last keystroke is looked up');
        assert.equal(ac.isOpen(), true);
        const items = [...win.document.querySelectorAll('.hc-ac-list li')];
        assert.deepEqual(items.map(li => li.textContent), ['series:kim possible1,234', 'kimchee2']);
        assert.equal(input.getAttribute('aria-expanded'), 'true');
        key(win, input, 'ArrowDown');
        key(win, input, 'ArrowDown');
        assert.equal(ac.activeIndex(), 1);
        key(win, input, 'ArrowDown');
        assert.equal(ac.activeIndex(), 0, 'wraps around');
        key(win, input, 'ArrowUp');
        assert.equal(ac.activeIndex(), 1);
        assert.equal(input.getAttribute('aria-activedescendant'), items[1].id);
        key(win, input, 'Enter');
        assert.equal(input.value, 'a, kimchee');
        assert.equal(ac.isOpen(), false);
    });

    test('Escape closes, mouse picks, Enter without a highlighted item does nothing', async () => {
        const { win, input, ac } = setup(async () => TAGS);
        await type(win, input, 'ki');
        key(win, input, 'Escape');
        assert.equal(ac.isOpen(), false);
        assert.equal(input.value, 'ki');
        await type(win, input, 'kim');
        key(win, input, 'Enter');
        assert.equal(input.value, 'kim');
        assert.equal(ac.isOpen(), false);
        await type(win, input, 'kim');
        win.document.querySelectorAll('.hc-ac-list li')[0].dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        assert.equal(input.value, 'series:kim possible');
    });

    test('fails silently: errors and empty results keep the list closed', async () => {
        const { win, input, ac } = setup(async () => { throw new Error('offline'); });
        await type(win, input, 'ki');
        assert.equal(ac.isOpen(), false);
        const second = setup(async () => []);
        await type(second.win, second.input, 'ki');
        assert.equal(second.ac.isOpen(), false);
    });

    test('a slow answer for an old query is ignored, and nothing opens after blur', async () => {
        let release;
        const { win, input, ac } = setup((q) => q === 'k' ? new Promise(r => { release = () => r(TAGS); }) : Promise.resolve([TAGS[1]]));
        await type(win, input, 'k');
        await type(win, input, 'ki');
        release();
        await tick(5);
        assert.deepEqual(ac.items().map(t => t.value), ['kimchee']);
        win.document.getElementById('other').focus();
        assert.equal(ac.isOpen(), false);
        await type(win, input, 'kim');
        assert.equal(ac.isOpen(), false, 'input no longer focused');
    });
});
