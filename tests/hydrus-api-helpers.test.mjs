// Tests for hydrus-api-helpers.js: the optional newer Hydrus Client API helpers
// (/request_new_permissions, /manage_pages/get_pages, /add_tags/search_tags).
// Formats follow hydrus docs/developer_api.md (client API version 97).
// fetch() is mocked directly: no HTTP server, no sockets, no firewall prompts.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createChromeMock, trackProcessErrors } from './helpers/chrome-mock.mjs';
import { readRepoFile } from './helpers/extract.mjs';

globalThis.chrome = createChromeMock();
const common = await import('../bg/common.js');

// Load the classic script the way a page does, with hcRequest/extractApiErrorMessage from common.js.
const ctx = vm.createContext({ hcRequest: common.hcRequest, extractApiErrorMessage: common.extractApiErrorMessage, console });
vm.runInContext(readRepoFile('hydrus-api-helpers.js'), ctx, { filename: 'hydrus-api-helpers.js' });
const h = (name) => vm.runInContext(name, ctx);
// Values created inside the vm context have that realm's prototypes; compare as plain JSON.
const plain = (value) => JSON.parse(JSON.stringify(value));

const API = 'http://127.0.0.1:45869';
const KEY = 'a'.repeat(64);

const realFetch = globalThis.fetch;
let fetchCalls;
function mockFetch(impl) {
    fetchCalls = [];
    globalThis.fetch = (url, options) => {
        fetchCalls.push({ url, options });
        return impl(url, options);
    };
}
const jsonResponse = (status, body) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let processErrors;
beforeEach(() => { processErrors = trackProcessErrors(); });
afterEach(() => {
    globalThis.fetch = realFetch;
    processErrors.stop();
    assert.deepEqual(processErrors.errors, [], 'no uncaught exceptions or unhandled rejections');
});

// The example from the /manage_pages/get_pages docs.
const DOC_PAGES = {
    pages: {
        name: 'top pages notebook', page_key: 'k0', page_state: 0, page_type: 10, is_media_page: false, selected: true,
        pages: [
            { name: 'files', page_key: 'k1', page_state: 0, page_type: 6, is_media_page: true, selected: false },
            { name: 'thread watcher', page_key: 'k2', page_state: 0, page_type: 9, is_media_page: true, selected: false },
            {
                name: 'pages', page_key: 'k3', page_state: 0, page_type: 10, is_media_page: false, selected: true,
                pages: [
                    { name: 'urls', page_key: 'k4', page_state: 0, page_type: 7, is_media_page: true, selected: true },
                    { name: 'files', page_key: 'k5', page_state: 0, page_type: 6, is_media_page: true, selected: false }
                ]
            }
        ]
    }
};

describe('/request_new_permissions (Request new API key)', () => {
    test('requests exactly the permissions Hydrus Companion uses, by their Hydrus IDs', () => {
        const p = plain(h('HC_HYDRUS_PERMISSIONS'));
        assert.equal(p.ADD_URLS, 0);
        assert.equal(p.ADD_FILES, 1);
        assert.equal(p.ADD_TAGS, 2);
        assert.equal(p.SEARCH_FILES, 3);
        assert.equal(p.MANAGE_PAGES, 4);
        assert.equal(p.MANAGE_HEADERS, 5);
        assert.equal(p.SEE_LOCAL_PATHS, 13);
        assert.deepEqual(plain(h('HC_REQUESTED_PERMISSIONS')), [0, 1, 2, 3, 4, 5]);
    });

    test('URL uses a JSON-encoded basic_permissions list and trims trailing slashes', () => {
        assert.equal(h('hcBuildRequestNewPermissionsUrl')(API + '//'),
            API + '/request_new_permissions?name=Hydrus%20Companion&basic_permissions=%5B0%2C1%2C2%2C3%2C4%2C5%5D');
        assert.equal(h('hcBuildRequestNewPermissionsUrl')(API, 'my script', [0, 1]),
            API + '/request_new_permissions?name=my%20script&basic_permissions=%5B0%2C1%5D');
    });

    test('a successful request returns the new access key (no access key header is sent)', async () => {
        mockFetch(async () => jsonResponse(200, { access_key: 'AB'.repeat(32) }));
        const result = plain(await h('hcRequestNewHydrusApiKey')(API + '/'));
        assert.deepEqual(result, { ok: true, accessKey: 'ab'.repeat(32) });
        assert.equal(fetchCalls.length, 1);
        assert.equal(fetchCalls[0].url, h('hcBuildRequestNewPermissionsUrl')(API));
        assert.equal(fetchCalls[0].options.method, 'GET');
        assert.equal(fetchCalls[0].options.headers['Hydrus-Client-API-Access-Key'], undefined);
    });

    test('dialog not open: surfaces the exact Hydrus error plus a hint', async () => {
        mockFetch(async () => jsonResponse(409, {
            error: 'The permission registration dialog is not open. Please open it under _services->review_ in the hydrus client.',
            exception_type: 'ConflictException',
            status_code: 409
        }));
        const result = plain(await h('hcRequestNewHydrusApiKey')(API));
        assert.equal(result.ok, false);
        assert.match(result.message, /HTTP 409/);
        assert.match(result.message, /ConflictException: The permission registration dialog is not open\. Please open it under _services->review_ in the hydrus client\./);
        assert.match(result.message, /from api request/);
    });

    test('Hydrus not running: network error message, no throw', async () => {
        mockFetch(async () => { throw new TypeError('Failed to fetch'); });
        const result = plain(await h('hcRequestNewHydrusApiKey')(API));
        assert.equal(result.ok, false);
        assert.match(result.message, /Could not reach Hydrus/);
    });

    test('a 200 without a valid 64-hex access key is rejected', async () => {
        for (const body of [{}, { access_key: 'short' }, { access_key: 'z'.repeat(64) }]) {
            mockFetch(async () => jsonResponse(200, body));
            const result = plain(await h('hcRequestNewHydrusApiKey')(API));
            assert.equal(result.ok, false);
            assert.match(result.message, /valid access key/);
        }
    });

    test('missing API URL is reported without a request', async () => {
        mockFetch(async () => jsonResponse(200, {}));
        const result = plain(await h('hcRequestNewHydrusApiKey')('  '));
        assert.equal(result.ok, false);
        assert.equal(fetchCalls.length, 0);
    });

    test('hcReplaceListEntry puts the key in the right client slot', () => {
        const replace = h('hcReplaceListEntry');
        assert.equal(replace('', 0, KEY), KEY);
        assert.equal(replace('old', 0, KEY), KEY);
        assert.equal(replace('one, two , three', 1, 'NEW'), 'one, NEW, three');
        assert.equal(replace('one', 2, 'NEW'), 'one, , NEW');
    });
});

describe('/manage_pages/get_pages (default page picker)', () => {
    test('flattens the nested tree into media pages with their notebook path', () => {
        const pages = plain(h('hcFlattenHydrusPages')(DOC_PAGES.pages));
        assert.deepEqual(pages.map(p => [p.name, p.pageType, p.typeLabel, p.path.join('/'), p.selected]), [
            ['files', 6, 'file search', '', false],
            ['thread watcher', 9, 'watcher', '', false],
            ['urls', 7, 'url downloader', 'pages', true],
            ['files', 6, 'file search', 'pages', false]
        ]);
        assert.equal(pages[2].pageKey, 'k4');
        // the whole response object works too
        assert.deepEqual(plain(h('hcFlattenHydrusPages')(DOC_PAGES)), pages);
    });

    test('keeps only pages add_url can target (url downloader, watcher; not gallery downloader), and de-duplicates names', () => {
        const pages = h('hcFlattenHydrusPages')({
            name: 'top', page_type: 10, is_media_page: false, pages: [
                { name: 'gallery', page_type: 1, is_media_page: true },
                { name: 'simple', page_type: 2, is_media_page: true },
                { name: 'empty notebook', page_type: 10, is_media_page: false },
                { name: 'nb', page_type: 10, is_media_page: false, pages: [{ name: 'gallery', page_type: 7, is_media_page: true }] },
                { name: 'dupes', page_type: 8, is_media_page: true },
                { page_type: 7, is_media_page: true }
            ]
        });
        const targetable = h('hcFilterTargetableHydrusPages')(pages);
        assert.deepEqual(plain(targetable).map(p => p.name + ':' + p.pageType), ['gallery:7']);
        assert.deepEqual(plain(h('hcUniqueHydrusPageNames')(targetable)), ['gallery']);
    });

    test('fetch sends the access key and returns all + targetable pages', async () => {
        mockFetch(async () => jsonResponse(200, DOC_PAGES));
        const result = plain(await h('hcFetchHydrusPages')(API + '/', KEY));
        assert.equal(fetchCalls[0].url, API + '/manage_pages/get_pages');
        assert.equal(fetchCalls[0].options.headers['Hydrus-Client-API-Access-Key'], KEY);
        assert.equal(result.ok, true);
        assert.equal(result.pages.length, 4);
        assert.deepEqual(result.targetable.map(p => p.name), ['thread watcher', 'urls']);
    });

    test('missing permission explains which one is needed', async () => {
        mockFetch(async () => jsonResponse(403, { error: 'You do not have permission to manage pages.', exception_type: 'InsufficientCredentialsException', status_code: 403 }));
        const result = plain(await h('hcFetchHydrusPages')(API, KEY));
        assert.equal(result.ok, false);
        assert.match(result.message, /InsufficientCredentialsException: You do not have permission/);
        assert.match(result.message, /manage pages/);
    });

    test('no credentials or a malformed body are reported cleanly', async () => {
        mockFetch(async () => jsonResponse(200, { nope: true }));
        assert.equal(plain(await h('hcFetchHydrusPages')(API, '')).ok, false);
        assert.equal(fetchCalls.length, 0);
        const result = plain(await h('hcFetchHydrusPages')(API, KEY));
        assert.equal(result.ok, false);
        assert.match(result.message, /page list/);
    });
});

describe('/add_tags/search_tags (tag autocomplete)', () => {
    test('builds the query with optional tag_service_key and tag_display_type', () => {
        const build = h('hcBuildSearchTagsUrl');
        assert.equal(build(API, 'series:kim possible'), API + '/add_tags/search_tags?search=series%3Akim%20possible');
        assert.equal(build(API + '/', 'kim', { tagServiceKey: '6c6f63616c2074616773', tagDisplayType: 'display' }),
            API + '/add_tags/search_tags?search=kim&tag_service_key=6c6f63616c2074616773&tag_display_type=display');
        assert.equal(build(API, 'kim', { tagDisplayType: 'bogus' }), API + '/add_tags/search_tags?search=kim');
    });

    test('parses tags with counts, highest count first, skipping junk', () => {
        const parse = h('hcParseSearchTagsResponse');
        const json = {
            autocomplete_text: { search_text: 'kim', inclusive: true },
            tags: [
                { value: 'kimchee', count: 2 },
                { value: 'series:kim possible', count: 3 },
                { value: '', count: 9 },
                null,
                { value: 'character:kimberly ann possible' }
            ]
        };
        assert.deepEqual(plain(parse(json)), [
            { value: 'series:kim possible', count: 3 },
            { value: 'kimchee', count: 2 },
            { value: 'character:kimberly ann possible', count: 0 }
        ]);
        assert.equal(parse(json, 1).length, 1);
        assert.deepEqual(plain(parse(null)), []);
        assert.deepEqual(plain(parse({ tags: 'x' })), []);
    });

    test('search sends the key header and returns tags', async () => {
        mockFetch(async () => jsonResponse(200, { autocomplete_text: {}, tags: [{ value: 'page:1', count: 10 }] }));
        const result = plain(await h('hcSearchHydrusTags')(API, KEY, '  page ', { tagServiceKey: 'abcd' }));
        assert.deepEqual(result, { ok: true, tags: [{ value: 'page:1', count: 10 }] });
        assert.equal(fetchCalls[0].url, API + '/add_tags/search_tags?search=page&tag_service_key=abcd');
        assert.equal(fetchCalls[0].options.headers['Hydrus-Client-API-Access-Key'], KEY);
    });

    test('empty query or missing credentials make no request', async () => {
        mockFetch(async () => jsonResponse(200, { tags: [] }));
        assert.deepEqual(plain(await h('hcSearchHydrusTags')(API, KEY, '   ')), { ok: true, tags: [] });
        assert.deepEqual(plain(await h('hcSearchHydrusTags')(API, '', 'kim')), { ok: true, tags: [] });
        assert.equal(fetchCalls.length, 0);
    });

    test('missing permission is flagged so the UI can stop asking; network errors are not', async () => {
        mockFetch(async () => jsonResponse(403, { error: 'no', status_code: 403 }));
        const denied = plain(await h('hcSearchHydrusTags')(API, KEY, 'kim'));
        assert.equal(denied.ok, false);
        assert.equal(denied.permissionDenied, true);
        mockFetch(async () => { throw new TypeError('Failed to fetch'); });
        const offline = plain(await h('hcSearchHydrusTags')(API, KEY, 'kim'));
        assert.equal(offline.ok, false);
        assert.equal(offline.permissionDenied, false);
    });

    test('tag service names resolve to keys through the mappings text', () => {
        const lookup = h('hcTagServiceKeyForName');
        assert.equal(lookup(common.DEFAULT_SERVICE_KEY_MAPPINGS, ' my tags '), '6c6f63616c2074616773');
        assert.equal(lookup(common.DEFAULT_SERVICE_KEY_MAPPINGS, 'downloader tags'), '646f776e6c6f616465722074616773');
        assert.equal(lookup(common.DEFAULT_SERVICE_KEY_MAPPINGS, 'unknown'), '');
        assert.equal(lookup('weird: name: 00ff', 'weird: name'), '00ff');
        assert.equal(lookup('', 'my tags'), '');
    });
});
