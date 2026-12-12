// Reverse image search URLs (bg/reverse-search.js): HTTPS everywhere, Google Lens,
// and upgrades for outdated custom templates from old menu configs.
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createChromeMock, tick } from './helpers/chrome-mock.mjs';

globalThis.chrome = createChromeMock();
const rs = await import('../bg/reverse-search.js');
const { lookup_site_to_url_map: sites, modernize_lookup_url_template: modernize, build_lookup_url } = rs;

const IMAGE = 'https://img.example.com/a b/ä.jpg?x=1&y=2#frag';
const ENCODED = encodeURIComponent(IMAGE);

describe('built-in lookup sites', () => {
    test('IQDB, IQDB 3D, SauceNAO and TinEye use HTTPS', () => {
        assert.equal(sites.iqdb, 'https://iqdb.org/?url=%TARGET_URL%');
        assert.equal(sites.iqdb3d, 'https://3d.iqdb.org/?url=%TARGET_URL%');
        assert.equal(sites.saucenao, 'https://saucenao.com/search.php?db=999&url=%TARGET_URL%');
        assert.equal(sites.tineye, 'https://tineye.com/search/?url=%TARGET_URL%');
    });

    test('every built-in site is HTTPS and has a %TARGET_URL% slot', () => {
        for (const [name, template] of Object.entries(sites)) {
            assert.match(template, /^https:\/\//, name);
            assert.ok(template.includes('%TARGET_URL%'), name);
        }
    });

    test('"google" opens Google Lens with the image URL encoded', () => {
        assert.equal(sites.google, 'https://lens.google.com/uploadbyurl?url=%TARGET_URL%');
        assert.equal(build_lookup_url(sites.google, IMAGE), 'https://lens.google.com/uploadbyurl?url=' + ENCODED);
    });

    test('build_lookup_url encodes the target URL into the template', () => {
        assert.equal(build_lookup_url(sites.iqdb, IMAGE), 'https://iqdb.org/?url=' + ENCODED);
        assert.equal(build_lookup_url(sites.saucenao, IMAGE), 'https://saucenao.com/search.php?db=999&url=' + ENCODED);
        assert.equal(build_lookup_url('https://a.example/?u=%TARGET_URL%&again=%TARGET_URL%', 'x y'), 'https://a.example/?u=x%20y&again=x%20y');
    });

    test('Twibooru and kheina open their search page (the form is filled in afterwards)', () => {
        assert.equal(build_lookup_url('twibooru', IMAGE), 'https://twibooru.org/search/reverse');
        assert.equal(build_lookup_url('kheina', IMAGE), 'https://kheina.com');
    });
});

describe('modernize_lookup_url_template() for legacy custom templates', () => {
    test('plain-HTTP IQDB / SauceNAO / TinEye / Google become HTTPS', () => {
        assert.equal(modernize('http://iqdb.org/?url=%TARGET_URL%'), 'https://iqdb.org/?url=%TARGET_URL%');
        assert.equal(modernize('http://3d.iqdb.org/?url=%TARGET_URL%'), 'https://3d.iqdb.org/?url=%TARGET_URL%');
        assert.equal(modernize('http://saucenao.com/search.php?url=%TARGET_URL%'), 'https://saucenao.com/search.php?url=%TARGET_URL%');
        assert.equal(modernize('http://www.saucenao.com/search.php?url=%TARGET_URL%'), 'https://www.saucenao.com/search.php?url=%TARGET_URL%');
        assert.equal(modernize('HTTP://TinEye.com/search?url=%TARGET_URL%'), 'https://TinEye.com/search?url=%TARGET_URL%');
        assert.equal(modernize('http://images.google.com/imghp?q=%TARGET_URL%'), 'https://images.google.com/imghp?q=%TARGET_URL%');
        assert.equal(modernize('http://iqdb.org:80/?url=%TARGET_URL%'), 'https://iqdb.org:80/?url=%TARGET_URL%');
    });

    test('the retired Google searchbyimage endpoint becomes Google Lens', () => {
        for (const legacy of [
            'http://www.google.com/searchbyimage?image_url=%TARGET_URL%',
            'https://www.google.com/searchbyimage?image_url=%TARGET_URL%',
            'https://google.co.uk/searchbyimage?site=search&sa=X&image_url=%TARGET_URL%',
            'https://www.google.com/searchbyimage?image_url=%TARGET_URL%&safe=off',
        ]) {
            assert.equal(modernize(legacy), sites.google, legacy);
        }
    });

    test('lookalike and unrelated domains are left untouched', () => {
        for (const url of [
            'http://iqdb.org.evil.example/?url=%TARGET_URL%',
            'http://notiqdb.org/?url=%TARGET_URL%',
            'http://evil-saucenao.com/?url=%TARGET_URL%',
            'http://tineye.com.example.net/?url=%TARGET_URL%',
            'http://yandex.com/images/search?url=%TARGET_URL%',
            'http://example.com/?q=http://iqdb.org/',
            'https://iqdb.org/?url=%TARGET_URL%',
        ]) {
            assert.equal(modernize(url), url, url);
        }
    });

    test('non-string templates pass through unchanged', () => {
        assert.equal(modernize(undefined), undefined);
        assert.equal(modernize(null), null);
    });
});

describe('IQDB / SauceNAO lookups request over HTTPS', () => {
    const realFetch = globalThis.fetch;
    afterEach(() => { globalThis.fetch = realFetch; });

    function captureFetches() {
        const urls = [];
        // never settles: we only care about the request URL
        globalThis.fetch = (url) => { urls.push(String(url)); return new Promise(() => {}); };
        return urls;
    }

    test('IQDB and IQDB 3D', async () => {
        const urls = captureFetches();
        rs.iqdb_lookup(IMAGE, false, {}, {}, {}, '', false, [], () => {});
        rs.iqdb_lookup(IMAGE, true, {}, {}, {}, '', false, [], () => {});
        await tick(0);
        assert.equal(urls.length, 2);
        assert.ok(urls[0].startsWith('https://iqdb.org/?'), urls[0]);
        assert.ok(urls[1].startsWith('https://3d.iqdb.org/?'), urls[1]);
        assert.ok(urls[0].includes('url=' + ENCODED) || urls[0].includes(encodeURIComponent(IMAGE).replace(/%20/g, '+')), urls[0]);
    });

    test('SauceNAO', async () => {
        const urls = captureFetches();
        rs.saucenao_lookup(IMAGE, {}, {}, {}, '', false, [], () => {});
        await tick(0);
        assert.equal(urls.length, 1);
        assert.match(urls[0], /^https:\/\/saucenao\.com\/search\.php\?/);
        assert.match(urls[0], /db=999/);
    });
});
