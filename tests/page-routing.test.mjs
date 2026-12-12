// Tests for domain based Hydrus page routing: %DOMAIN% expansion, auto-matching
// open url downloader / watcher pages by domain (hydrus-api-helpers.js), the
// service worker side get_pages cache and fallbacks (bg/page-routing.js), and the
// destination_page_name that download_url_internal() actually sends to Hydrus.
// fetch() is mocked: no HTTP server, no sockets, no firewall prompts.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createChromeMock, trackProcessErrors, tick } from './helpers/chrome-mock.mjs';
import { readRepoFile } from './helpers/extract.mjs';

const chrome = createChromeMock({
    tabs: [{ id: 7, url: 'https://artsite.test/posts/1', title: 'Example', active: true, index: 0, windowId: 1 }],
});
globalThis.chrome = chrome;
const common = await import('../bg/common.js');
const routing = await import('../bg/page-routing.js');
const actions = await import('../bg/hydrus-actions.js');

// The classic script as the options page loads it, for the pure helpers.
const ctx = vm.createContext({ hcRequest: common.hcRequest, extractApiErrorMessage: common.extractApiErrorMessage, console, URL });
vm.runInContext(readRepoFile('hydrus-api-helpers.js'), ctx, { filename: 'hydrus-api-helpers.js' });
const h = (name) => vm.runInContext(name, ctx);
const plain = (value) => JSON.parse(JSON.stringify(value));

const API = 'http://127.0.0.1:45869';
const KEY = 'b'.repeat(64);
const CREDS = { APIURL: API, APIKey: KEY, NetworkTimeout: 0, ServiceKeyMappings: common.DEFAULT_SERVICE_KEY_MAPPINGS };

const page = (name, pageType = 7, extra = {}) => ({ name, pageType, typeLabel: '', pageKey: '', path: [], selected: false, ...extra });

// Sample /manage_pages/get_pages response with mixed page types.
const GET_PAGES = {
    pages: {
        name: 'top pages notebook', page_key: 'k0', page_type: 10, is_media_page: false, selected: true,
        pages: [
            { name: 'artsite.test', page_key: 'k1', page_type: 7, is_media_page: true, selected: false },
            { name: 'boards.test', page_key: 'k2', page_type: 7, is_media_page: true, selected: false },
            { name: 'sub.examplegallery.org', page_key: 'k3', page_type: 1, is_media_page: true, selected: true },
            { name: 'example', page_key: 'k4', page_type: 7, is_media_page: true, selected: false },
            { name: 'url import', page_key: 'k5', page_type: 7, is_media_page: true, selected: false },
            { name: 'files', page_key: 'k6', page_type: 6, is_media_page: true, selected: false }
        ]
    }
};

const realFetch = globalThis.fetch;
let fetchCalls;
function mockFetch(impl) {
    fetchCalls = [];
    globalThis.fetch = async (url, options) => {
        fetchCalls.push({ url: String(url), options });
        return impl(String(url), options);
    };
}
const jsonResponse = (status, body) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const callsTo = (path) => fetchCalls.filter(c => c.url.startsWith(API + path));

let processErrors;
beforeEach(() => {
    processErrors = trackProcessErrors();
    routing.clearOpenPagesCache();
});
afterEach(() => {
    globalThis.fetch = realFetch;
    processErrors.stop();
    assert.deepEqual(processErrors.errors, [], 'no uncaught exceptions or unhandled rejections');
});

describe('Fetch open pages: only url downloader and watcher pages are targetable', () => {
    test('gallery downloader (1) is filtered out, url downloader (7) and watcher (9) are kept', () => {
        assert.deepEqual(plain(h('HC_HYDRUS_TARGETABLE_PAGE_TYPES')), [7, 9]);
        const pages = h('hcFlattenHydrusPages')(GET_PAGES.pages);
        const targetable = plain(h('hcFilterTargetableHydrusPages')(pages));
        assert.deepEqual(targetable.map(p => p.name + ':' + p.pageType), ['artsite.test:7', 'boards.test:7', 'example:7', 'url import:7']);
        const withWatcher = plain(h('hcFilterTargetableHydrusPages')([page('thread', 9), page('gallery', 1), page('simple', 2), page('urls', 7)]));
        assert.deepEqual(withWatcher.map(p => p.name), ['thread', 'urls']);
    });

    test('hcFetchHydrusPages().targetable leaves gallery downloader pages out', async () => {
        mockFetch(async () => jsonResponse(200, GET_PAGES));
        const result = plain(await h('hcFetchHydrusPages')(API, KEY));
        assert.equal(result.ok, true);
        assert.equal(result.pages.length, 6);
        assert.ok(!result.targetable.some(p => p.pageType === 1));
        assert.deepEqual(result.targetable.map(p => p.name), ['artsite.test', 'boards.test', 'example', 'url import']);
    });
});

describe('%DOMAIN% expansion', () => {
    test('hostname: lowercased, leading www. stripped, subdomains kept', () => {
        const host = h('hcHostnameForUrl');
        assert.equal(host('https://www.Artsite.Test/posts/123'), 'artsite.test');
        assert.equal(host('https://sub.examplegallery.org/en/posts?tags=landscape'), 'sub.examplegallery.org');
        assert.equal(host('https://tags.nested.test/posts/1'), 'tags.nested.test');
        assert.equal(host('http://www.example.com./x'), 'example.com');
        assert.equal(host('not a url'), '');
        assert.equal(host(''), '');
        assert.equal(host(undefined), '');
        assert.equal(host('data:image/png;base64,AAAA'), '');
    });

    test('expands any case of %DOMAIN%, keeps other text, leaves plain names alone', () => {
        const expand = h('hcExpandDomainPlaceholder');
        assert.equal(expand('%DOMAIN%', 'https://www.artsite.test/posts/1'), 'artsite.test');
        assert.equal(expand('%domain%', 'https://sub.examplegallery.org/posts/abc'), 'sub.examplegallery.org');
        assert.equal(expand('HC %Domain% queue', 'https://boards.test/index.php'), 'HC boards.test queue');
        assert.equal(expand('url import', 'https://artsite.test/'), 'url import');
        assert.equal(expand('url import', 'not a url'), 'url import');
    });

    test('invalid URLs expand to an empty name instead of throwing', () => {
        const expand = h('hcExpandDomainPlaceholder');
        assert.equal(expand('%DOMAIN%', 'not a url'), '');
        assert.equal(expand('HC-%DOMAIN%', ''), '');
        assert.equal(expand(undefined, 'https://artsite.test/'), '');
    });

    test('base domain approximation', () => {
        const base = (host) => plain(h('hcBaseDomainForHost')(host));
        assert.deepEqual(base('sub.examplegallery.org'), { domain: 'examplegallery.org', label: 'examplegallery' });
        assert.deepEqual(base('artsite.test'), { domain: 'artsite.test', label: 'artsite' });
        assert.deepEqual(base('tags.nested.test'), { domain: 'nested.test', label: 'nested' });
        assert.deepEqual(base('img.example.co.uk'), { domain: 'example.co.uk', label: 'example' });
        assert.deepEqual(base('localhost'), { domain: 'localhost', label: 'localhost' });
    });
});

describe('hcFindMatchingPageForUrl', () => {
    const find = (url, pages) => {
        const match = h('hcFindMatchingPageForUrl')(url, pages);
        return match ? match.name : null;
    };

    test('exact full hostname match (case-insensitive, trimmed)', () => {
        const pages = [page('url import'), page(' Artsite.Test '), page('artsite')];
        assert.equal(find('https://www.artsite.test/posts/1', pages), ' Artsite.Test ');
        assert.equal(find('https://sub.examplegallery.org/posts/x', [page('example'), page('Sub.Examplegallery.Org')]), 'Sub.Examplegallery.Org');
    });

    test('base domain match', () => {
        assert.equal(find('https://sub.examplegallery.org/posts/x', [page('url import'), page('examplegallery.org')]), 'examplegallery.org');
        assert.equal(find('https://cdn1.artsite.test/data/aa/bb/x.png', [page('url import'), page('artsite')]), 'artsite');
        assert.equal(find('https://artsite.test/posts/1', [page('artsite')]), 'artsite');
    });

    test('substring match: example, sub.example, tags', () => {
        assert.equal(find('https://sub.examplegallery.org/en/posts?tags=landscape', [page('url import'), page('example')]), 'example');
        assert.equal(find('https://sub.examplegallery.org/en/posts?tags=landscape', [page('url import'), page('sub.example')]), 'sub.example');
        assert.equal(find('https://tags.nested.test/posts/123', [page('url import'), page('artsite'), page('tags')]), 'tags');
    });

    test('prefers the longest / most specific substring match', () => {
        const pages = [page('exam'), page('sub.example'), page('example')];
        assert.equal(find('https://sub.examplegallery.org/posts/x', pages), 'sub.example');
        assert.equal(find('https://beta.examplegallery.org/posts/x', pages), 'example');
    });

    test('earlier steps beat longer substring matches', () => {
        assert.equal(find('https://sub.examplegallery.org/p', [page('sub.examplegal'), page('sub.examplegallery.org')]), 'sub.examplegallery.org');
        assert.equal(find('https://sub.examplegallery.org/p', [page('sub.examplegal'), page('examplegallery')]), 'examplegallery');
    });

    test('url downloader pages win over watchers; watchers still match alone', () => {
        assert.equal(find('https://boards.4chan.org/a/thread/1', [page('4chan', 9, { pageKey: 'w' }), page('4chan', 7, { pageKey: 'u' })]), '4chan');
        const m = h('hcFindMatchingPageForUrl')('https://boards.4chan.org/a/thread/1', [page('4chan', 9, { pageKey: 'w' }), page('4chan', 7, { pageKey: 'u' })]);
        assert.equal(m.pageKey, 'u');
        assert.equal(find('https://boards.4chan.org/a/thread/1', [page('4chan thread', 9), page('4chan', 9)]), '4chan');
    });

    test('gallery downloader and other page types are never matched', () => {
        assert.equal(find('https://sub.examplegallery.org/p', [page('sub.examplegallery.org', 1), page('example', 6), page('example', 2)]), null);
    });

    test('ignores very short or generic names', () => {
        const pages = [page('a'), page('e6'), page('url import'), page('com'), page('www'), page('net'), page(''), page('   ')];
        assert.equal(find('https://www.artsite.test/posts/1', pages), null);
        assert.equal(find('https://sub.examplegallery.org/p', pages), null);
    });

    test('no match, bad URLs and bad page lists return null', () => {
        assert.equal(find('https://unrelated.test/post/1', [page('url import'), page('artsite.test'), page('example')]), null);
        assert.equal(find('not a url', [page('example')]), null);
        assert.equal(find('https://artsite.test/', null), null);
        assert.equal(find('https://artsite.test/', [null, { name: 5, pageType: 7 }]), null);
    });
});

describe('hcChooseDestinationPage (both options together)', () => {
    const choose = (args) => h('hcChooseDestinationPage')(args);
    const pages = plain(h('hcFlattenHydrusPages')(GET_PAGES.pages));

    test('auto-match wins over the default page when a page matches', () => {
        assert.equal(choose({ url: 'https://sub.examplegallery.org/posts/x', configuredName: 'url import', autoMatch: true, pages }), 'example');
        assert.equal(choose({ url: 'https://artsite.test/posts/1', configuredName: '%DOMAIN%', autoMatch: true, pages }), 'artsite.test');
    });

    test('no match falls back to the default page, expanding %DOMAIN%', () => {
        assert.equal(choose({ url: 'https://tags.nested.test/posts/1', configuredName: 'url import', autoMatch: true, pages }), 'url import');
        assert.equal(choose({ url: 'https://www.tags.nested.test/posts/1', configuredName: '%DOMAIN%', autoMatch: true, pages }), 'tags.nested.test');
        assert.equal(choose({ url: 'https://tags.nested.test/posts/1', configuredName: undefined, autoMatch: true, pages }), null);
        assert.equal(choose({ url: 'https://tags.nested.test/posts/1', configuredName: '', autoMatch: true, pages }), null);
    });

    test('pages unknown (lookup failed) or auto-match off: default page only', () => {
        assert.equal(choose({ url: 'https://sub.examplegallery.org/posts/x', configuredName: 'url import', autoMatch: true, pages: null }), 'url import');
        assert.equal(choose({ url: 'https://sub.examplegallery.org/posts/x', configuredName: 'url import', autoMatch: false, pages }), 'url import');
    });

    test('an explicit per-action page is respected (with %DOMAIN% expansion)', () => {
        assert.equal(choose({ url: 'https://sub.examplegallery.org/posts/x', configuredName: 'HC', explicit: true, autoMatch: true, pages }), 'HC');
        assert.equal(choose({ url: 'https://www.artsite.test/posts/1', configuredName: 'HC %DOMAIN%', explicit: true, autoMatch: true, pages }), 'HC artsite.test');
    });

    test('%DOMAIN% with no hostname leaves the page name out (Hydrus default page)', () => {
        assert.equal(choose({ url: 'not a url', configuredName: '%DOMAIN%', autoMatch: true, pages }), null);
        assert.equal(choose({ url: 'not a url', configuredName: 'HC-%DOMAIN%', explicit: true }), null);
    });
});

describe('service worker: get_pages cache and fallbacks (bg/page-routing.js)', () => {
    test('the bg module re-exports the shared helpers', () => {
        assert.equal(routing.hcHostnameForUrl('https://www.artsite.test/'), 'artsite.test');
        assert.equal(typeof routing.hcFindMatchingPageForUrl, 'function');
    });

    test('auto-match resolves through get_pages and caches it for 5 seconds per API URL + key', async () => {
        mockFetch(async () => jsonResponse(200, GET_PAGES));
        let now = 1000;
        const opts = { api: 'hydrus', autoMatch: true, now: () => now };
        const data = { destination_page_name: 'url import' };
        assert.equal(await routing.resolveDestinationPageName('https://sub.examplegallery.org/p/1', {}, data, CREDS, opts), 'example');
        assert.equal(await routing.resolveDestinationPageName('https://artsite.test/posts/1', {}, data, CREDS, opts), 'artsite.test');
        assert.equal(await routing.resolveDestinationPageName('https://tags.nested.test/posts/1', {}, data, CREDS, opts), 'url import');
        assert.equal(callsTo('/manage_pages/get_pages').length, 1, 'one get_pages call for three URLs');
        assert.equal(fetchCalls[0].options.headers['Hydrus-Client-API-Access-Key'], KEY);
        await routing.resolveDestinationPageName('https://artsite.test/posts/2', {}, data, { ...CREDS, APIKey: 'c'.repeat(64) }, opts);
        assert.equal(callsTo('/manage_pages/get_pages').length, 2, 'another key is cached separately');
        now += routing.OPEN_PAGES_CACHE_MS + 1;
        await routing.resolveDestinationPageName('https://artsite.test/posts/3', {}, data, CREDS, opts);
        assert.equal(callsTo('/manage_pages/get_pages').length, 3, 'refreshed after the cache expires');
    });

    test('concurrent sends share one get_pages request', async () => {
        mockFetch(async () => { await tick(5); return jsonResponse(200, GET_PAGES); });
        const opts = { api: 'hydrus', autoMatch: true };
        const results = await Promise.all(['https://artsite.test/a', 'https://boards.test/b', 'https://sub.examplegallery.org/c']
            .map(u => routing.resolveDestinationPageName(u, {}, { destination_page_name: 'url import' }, CREDS, opts)));
        assert.deepEqual(results, ['artsite.test', 'boards.test', 'example']);
        assert.equal(callsTo('/manage_pages/get_pages').length, 1);
    });

    test('get_pages failing (no permission, Hydrus down, timeout-like errors) falls back to the default page', async () => {
        const opts = { api: 'hydrus', autoMatch: true };
        mockFetch(async () => jsonResponse(403, { error: 'You do not have permission to manage pages.', status_code: 403 }));
        assert.equal(await routing.resolveDestinationPageName('https://sub.examplegallery.org/p', {}, { destination_page_name: 'url import' }, CREDS, opts), 'url import');
        routing.clearOpenPagesCache();
        mockFetch(async () => { throw new TypeError('Failed to fetch'); });
        assert.equal(await routing.resolveDestinationPageName('https://artsite.test/p', {}, { destination_page_name: '%DOMAIN%' }, CREDS, opts), 'artsite.test');
        routing.clearOpenPagesCache();
        mockFetch(async () => jsonResponse(200, { nope: true }));
        assert.equal(await routing.resolveDestinationPageName('https://artsite.test/p', {}, {}, CREDS, opts), null);
        routing.clearOpenPagesCache();
        const throwingRequest = () => { throw new Error('boom'); };
        assert.equal(await routing.resolveDestinationPageName('https://artsite.test/p', {}, { destination_page_name: 'url import' }, CREDS, { ...opts, requestFn: throwingRequest }), 'url import');
    });

    test('no get_pages call when auto-match is off, the action has its own page, the URL has no host, or for hydownloader', async () => {
        mockFetch(async () => jsonResponse(200, GET_PAGES));
        const data = { destination_page_name: 'HC %DOMAIN%' };
        assert.equal(await routing.resolveDestinationPageName('https://artsite.test/p', {}, data, CREDS, { autoMatch: false }), 'HC artsite.test');
        assert.equal(await routing.resolveDestinationPageName('https://artsite.test/p', { target_page: 'name', target_page_name: 'HC %DOMAIN%' }, data, CREDS, { autoMatch: true }), 'HC artsite.test');
        assert.equal(await routing.resolveDestinationPageName('not a url', {}, { destination_page_name: 'url import' }, CREDS, { autoMatch: true }), 'url import');
        assert.equal(await routing.resolveDestinationPageName('https://artsite.test/p', {}, data, CREDS, { api: 'hydownloader', autoMatch: true }), 'HC artsite.test');
        assert.equal(callsTo('/manage_pages/get_pages').length, 0);
    });

    test('target_page "default" still counts as no explicit page', () => {
        assert.equal(routing.actionHasExplicitTargetPage({ target_page: 'default' }), false);
        assert.equal(routing.actionHasExplicitTargetPage({}), false);
        for (const t of ['name', 'template', 'ask', 'new']) assert.equal(routing.actionHasExplicitTargetPage({ target_page: t }), true);
    });
});

describe('download_url_internal sends the routed destination_page_name to /add_urls/add_url', () => {
    function hydrusMock({ getPages = () => jsonResponse(200, GET_PAGES) } = {}) {
        mockFetch(async (url) => {
            if (url.startsWith(API + '/manage_pages/get_pages')) return getPages();
            if (url.startsWith(API + '/add_urls/get_url_info')) return jsonResponse(200, { url_type: 0, normalised_url: url });
            if (url.startsWith(API + '/add_urls/get_url_files')) return jsonResponse(200, { normalised_url: url, url_file_statuses: [] });
            if (url.startsWith(API + '/add_urls/add_url')) return jsonResponse(200, { human_result_text: 'ok', normalised_url: '' });
            return jsonResponse(404, {});
        });
    }
    async function sentBodies(count) {
        for (let i = 0; i < 200 && callsTo('/add_urls/add_url').length < count; i++) await tick(5);
        return callsTo('/add_urls/add_url').map(c => JSON.parse(c.options.body));
    }
    const tagData = (extra = {}) => ({ service_names_to_tags: {}, ...extra });

    test('auto-match on: each URL of a multi-URL send goes to its own site page, others to the default', async () => {
        chrome.storage.sync.data.AutoMatchPageByDomain = true;
        hydrusMock();
        const shared = tagData({ destination_page_name: 'url import' });
        for (const url of ['https://sub.examplegallery.org/posts/abc', 'https://artsite.test/posts/1', 'https://tags.nested.test/posts/9']) {
            actions.download_url_internal(CREDS, url, shared, {}, '', {}, false);
        }
        const bodies = await sentBodies(3);
        const byUrl = Object.fromEntries(bodies.map(b => [b.url, b.destination_page_name]));
        assert.deepEqual(byUrl, {
            'https://sub.examplegallery.org/posts/abc': 'example',
            'https://artsite.test/posts/1': 'artsite.test',
            'https://tags.nested.test/posts/9': 'url import'
        });
        assert.equal(shared.destination_page_name, 'url import', 'shared tag/page data is not modified');
        assert.equal(callsTo('/manage_pages/get_pages').length, 1);
    });

    test('get_pages failing never fails the download: the default page is used', async () => {
        chrome.storage.sync.data.AutoMatchPageByDomain = true;
        hydrusMock({ getPages: () => jsonResponse(403, { error: 'no', status_code: 403 }) });
        actions.download_url_internal(CREDS, 'https://sub.examplegallery.org/posts/abc', tagData({ destination_page_name: 'url import' }), {}, '', {}, false);
        const bodies = await sentBodies(1);
        assert.equal(bodies.length, 1);
        assert.equal(bodies[0].destination_page_name, 'url import');
    });

    test('auto-match off (the default): %DOMAIN% is expanded and no get_pages call is made', async () => {
        delete chrome.storage.sync.data.AutoMatchPageByDomain;
        assert.equal(common.DEFAULT_AUTO_MATCH_PAGE_BY_DOMAIN, false);
        hydrusMock();
        actions.download_url_internal(CREDS, 'https://www.artsite.test/posts/1', tagData({ destination_page_name: '%DOMAIN%' }), {}, '', {}, false);
        actions.download_url_internal(CREDS, 'https://sub.examplegallery.org/posts/abc', tagData({ destination_page_name: 'url import' }), {}, '', {}, false);
        const bodies = await sentBodies(2);
        const byUrl = Object.fromEntries(bodies.map(b => [b.url, b.destination_page_name]));
        assert.deepEqual(byUrl, { 'https://www.artsite.test/posts/1': 'artsite.test', 'https://sub.examplegallery.org/posts/abc': 'url import' });
        assert.equal(callsTo('/manage_pages/get_pages').length, 0);
    });

    test('no default page and no match: destination_page_name is left out', async () => {
        chrome.storage.sync.data.AutoMatchPageByDomain = true;
        hydrusMock();
        actions.download_url_internal(CREDS, 'https://tags.nested.test/posts/9', tagData(), {}, '', {}, false);
        const bodies = await sentBodies(1);
        assert.equal('destination_page_name' in bodies[0], false);
    });

    test('a menu action with its own target_page_name keeps it (with %DOMAIN% expanded)', async () => {
        chrome.storage.sync.data.AutoMatchPageByDomain = true;
        hydrusMock();
        const action = { target_page: 'name', target_page_name: 'HC %DOMAIN%' };
        actions.download_url_internal(CREDS, 'https://sub.examplegallery.org/posts/abc', tagData({ destination_page_name: 'HC %DOMAIN%' }), action, '', {}, false);
        const bodies = await sentBodies(1);
        assert.equal(bodies[0].destination_page_name, 'HC sub.examplegallery.org');
        assert.equal(callsTo('/manage_pages/get_pages').length, 0);
    });
});

describe('options page wiring', () => {
    test('checkbox and %DOMAIN% hint sit next to the default page, and the setting is saved, restored and exported', () => {
        const html = readRepoFile('options.html');
        const def = html.indexOf('id="DefaultPage"');
        const box = html.indexOf('<input type="checkbox" id="AutoMatchPageByDomain">');
        assert.ok(def > 0 && box > def && box - def < 2500, 'checkbox right after the default page field');
        assert.match(html, /%DOMAIN%/);
        assert.match(html, /Gallery downloader pages are not listed/);
        const js = readRepoFile('options.js');
        assert.match(js, /AutoMatchPageByDomain: DEFAULT_AUTO_MATCH_PAGE_BY_DOMAIN/, 'in the defaults used by restore/export/reset');
        assert.match(js, /AutoMatchPageByDomain: document\.getElementById\('AutoMatchPageByDomain'\)\.checked/, 'saved');
        assert.match(js, /document\.getElementById\('AutoMatchPageByDomain'\)\.checked = items\.AutoMatchPageByDomain/, 'restored / imported');
        assert.match(readRepoFile('help_changelog.html'), /%DOMAIN%/);
    });
});

