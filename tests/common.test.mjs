// Tests for common.js (shared by the service worker, pages and content script)
// plus the Hydrus service helpers in options.js / utilities.js.
// fetch() is mocked directly: no HTTP server, no sockets, no firewall prompts.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createChromeMock, trackProcessErrors, tick } from './helpers/chrome-mock.mjs';
import { extractDeclarations, readRepoFile, topLevelDeclarations } from './helpers/extract.mjs';

globalThis.chrome = createChromeMock();
const common = await import('../bg/common.js');
const { FetchXMLHttpRequest, hcRequest, extractApiErrorMessage, apiErrorDetails } = common;

const realFetch = globalThis.fetch;
let fetchCalls;
function mockFetch(impl) {
    fetchCalls = [];
    globalThis.fetch = (url, options) => {
        fetchCalls.push({ url, options });
        return impl(url, options);
    };
}
const jsonResponse = (status, body, statusText = '') =>
    new Response(JSON.stringify(body), { status, statusText, headers: { 'Content-Type': 'application/json' } });
// A fetch that never settles on its own, only when its AbortSignal fires.
const hangingFetch = (url, options) => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')));
});

// Send a request and record which handlers fire (and how often).
function sendTracked(configure) {
    const xhr = new FetchXMLHttpRequest();
    const fired = [];
    xhr.onload = () => fired.push('load');
    xhr.onerror = () => fired.push('error');
    xhr.ontimeout = () => fired.push('timeout');
    configure(xhr);
    return { xhr, fired };
}

let processErrors;
beforeEach(() => { processErrors = trackProcessErrors(); });
afterEach(() => {
    globalThis.fetch = realFetch;
    processErrors.stop();
    assert.deepEqual(processErrors.errors, [], 'no uncaught exceptions or unhandled rejections');
});

describe('FetchXMLHttpRequest', () => {
    test('200 JSON response fires onload once with status, body and headers', async () => {
        mockFetch(async () => jsonResponse(200, { version: 80, hydrus_version: 600 }, 'OK'));
        const { xhr, fired } = sendTracked(x => {
            x.open('GET', 'http://127.0.0.1:45869/api_version');
            x.setRequestHeader('Hydrus-Client-API-Access-Key', 'abc');
            x.send();
        });
        await tick(10);
        assert.deepEqual(fired, ['load']);
        assert.equal(xhr.status, 200);
        assert.equal(xhr.statusText, 'OK');
        assert.deepEqual(JSON.parse(xhr.responseText), { version: 80, hydrus_version: 600 });
        assert.equal(xhr.errorMessage, '');
        assert.equal(xhr.getResponseHeader('content-type'), 'application/json');
        assert.equal(fetchCalls.length, 1);
        assert.equal(fetchCalls[0].options.method, 'GET');
        assert.equal(fetchCalls[0].options.body, undefined, 'GET never sends a body');
        assert.equal(fetchCalls[0].options.headers['Hydrus-Client-API-Access-Key'], 'abc');
    });

    test('POST passes the body and headers through to fetch', async () => {
        mockFetch(async () => jsonResponse(200, {}));
        sendTracked(x => {
            x.open('POST', 'http://127.0.0.1:45869/add_urls/add_url');
            x.setRequestHeader('Content-Type', 'application/json');
            x.send('{"url":"https://example.com"}');
        });
        await tick(10);
        assert.equal(fetchCalls[0].options.method, 'POST');
        assert.equal(fetchCalls[0].options.body, '{"url":"https://example.com"}');
        assert.equal(fetchCalls[0].options.headers['Content-Type'], 'application/json');
    });

    test('403 with a Hydrus JSON error body surfaces the Hydrus error text', async () => {
        mockFetch(async () => jsonResponse(403, {
            error: 'Problem parsing Hydrus-Client-API-Access-Key!',
            exception_type: 'BadRequestException',
            status_code: 403,
        }, 'Forbidden'));
        const { xhr, fired } = sendTracked(x => { x.open('GET', 'http://127.0.0.1:45869/verify_access_key'); x.send(); });
        await tick(10);
        assert.deepEqual(fired, ['load'], 'HTTP errors still arrive via onload, like XHR');
        assert.equal(xhr.status, 403);
        assert.equal(xhr.errorMessage, 'BadRequestException: Problem parsing Hydrus-Client-API-Access-Key!');
        assert.equal(apiErrorDetails(xhr), ' Details: BadRequestException: Problem parsing Hydrus-Client-API-Access-Key!');
    });

    test('500 with an HTML body strips the markup from the error message', async () => {
        mockFetch(async () => new Response('<html><body><h1>500 Internal Server Error</h1>\n<p>Something broke</p></body></html>', { status: 500, statusText: 'Internal Server Error' }));
        const { xhr, fired } = sendTracked(x => { x.open('GET', 'http://127.0.0.1:45869/x'); x.send(); });
        await tick(10);
        assert.deepEqual(fired, ['load']);
        assert.equal(xhr.status, 500);
        assert.equal(xhr.errorMessage, '500 Internal Server Error Something broke');
    });

    test('a timeout fires only ontimeout and aborts the underlying fetch', async () => {
        mockFetch(hangingFetch);
        const { xhr, fired } = sendTracked(x => { x.open('GET', 'http://127.0.0.1:45869/slow'); x.timeout = 20; x.send(); });
        await tick(80);
        assert.deepEqual(fired, ['timeout'], 'no onerror after the abort rejection');
        assert.equal(xhr.errorMessage, 'Network timeout after 20 ms');
        assert.equal(fetchCalls[0].options.signal.aborted, true);
    });

    test('no timeout is armed when timeout is 0', async () => {
        mockFetch(hangingFetch);
        const { xhr, fired } = sendTracked(x => { x.open('GET', 'http://127.0.0.1:45869/slow'); x.send(); });
        await tick(30);
        assert.deepEqual(fired, []);
        xhr.abort();
        await tick(5);
        assert.deepEqual(fired, []);
    });

    test('a network error fires onerror once with a description', async () => {
        mockFetch(async () => { throw new TypeError('fetch failed'); });
        const { xhr, fired } = sendTracked(x => { x.open('GET', 'http://127.0.0.1:45869/'); x.send(); });
        await tick(10);
        assert.deepEqual(fired, ['error']);
        assert.equal(xhr.status, 0);
        assert.equal(xhr.errorMessage, 'Network error: fetch failed');
    });

    test('fetch throwing synchronously (e.g. bad URL) becomes onerror, not an exception', async () => {
        mockFetch(() => { throw new TypeError('Failed to parse URL'); });
        const { fired } = sendTracked(x => { x.open('GET', 'not a url'); x.send(); });
        await tick(10);
        assert.deepEqual(fired, ['error']);
    });

    test('a crashing onload handler is contained (no unhandled rejection)', async () => {
        mockFetch(async () => new Response('not json', { status: 200 }));
        const warnings = [];
        const realWarn = console.warn;
        console.warn = (...args) => warnings.push(args);
        try {
            const xhr = new FetchXMLHttpRequest();
            let calls = 0;
            xhr.onload = () => { calls++; JSON.parse(xhr.responseText); };
            xhr.onerror = () => { calls += 100; };
            xhr.open('GET', 'http://127.0.0.1:45869/');
            xhr.send();
            await tick(10);
            assert.equal(calls, 1, 'onload ran once and onerror never ran');
        } finally {
            console.warn = realWarn;
        }
        assert.equal(warnings.length, 1);
        assert.match(String(warnings[0][0]), /error in load handler/);
    });

    test('abort() cancels the request and fires no handler', async () => {
        mockFetch(hangingFetch);
        const { xhr, fired } = sendTracked(x => { x.open('GET', 'http://127.0.0.1:45869/'); x.timeout = 20; x.send(); });
        xhr.abort();
        await tick(60);
        assert.deepEqual(fired, []);
        assert.equal(fetchCalls[0].options.signal.aborted, true);
    });

    test('a response that arrives after abort() is ignored', async () => {
        let resolveFetch;
        mockFetch(() => new Promise(resolve => { resolveFetch = resolve; }));
        const { xhr, fired } = sendTracked(x => { x.open('GET', 'http://127.0.0.1:45869/'); x.send(); });
        xhr.abort();
        resolveFetch(jsonResponse(200, { late: true }));
        await tick(10);
        assert.deepEqual(fired, []);
        assert.equal(xhr.responseText, '');
    });
});

describe('hcRequest()', () => {
    test('resolves ok with parsed JSON', async () => {
        mockFetch(async () => jsonResponse(200, { services: {} }));
        const res = await hcRequest({ url: 'http://127.0.0.1:45869/get_services', headers: { 'Hydrus-Client-API-Access-Key': 'k' } });
        assert.equal(res.ok, true);
        assert.equal(res.status, 200);
        assert.deepEqual(res.json, { services: {} });
        assert.equal(res.timedOut, false);
        assert.equal(res.networkError, false);
        assert.equal(fetchCalls[0].options.headers['Hydrus-Client-API-Access-Key'], 'k');
    });

    test('resolves (never rejects) with the API error on HTTP errors', async () => {
        mockFetch(async () => jsonResponse(401, { error: 'Missing access key', exception_type: 'MissingCredentialsException' }));
        const res = await hcRequest({ url: 'http://127.0.0.1:45869/get_services' });
        assert.equal(res.ok, false);
        assert.equal(res.status, 401);
        assert.equal(res.errorMessage, 'MissingCredentialsException: Missing access key');
    });

    test('flags timeouts and network errors', async () => {
        mockFetch(hangingFetch);
        const timedOut = await hcRequest({ url: 'http://127.0.0.1:45869/', timeout: 15 });
        assert.equal(timedOut.timedOut, true);
        assert.equal(timedOut.ok, false);

        mockFetch(async () => { throw new TypeError('fetch failed'); });
        const failed = await hcRequest({ url: 'http://127.0.0.1:45869/' });
        assert.equal(failed.networkError, true);
        assert.equal(failed.errorMessage, 'Network error: fetch failed');
    });

    test('non-JSON success bodies give json: null', async () => {
        mockFetch(async () => new Response('plain text', { status: 200 }));
        const res = await hcRequest({ url: 'http://127.0.0.1:45869/' });
        assert.equal(res.ok, true);
        assert.equal(res.json, null);
        assert.equal(res.text, 'plain text');
    });
});

describe('extractApiErrorMessage() / apiErrorDetails()', () => {
    test('Hydrus JSON errors include the exception type', () => {
        assert.equal(extractApiErrorMessage('{"error":"File not found","exception_type":"NotFoundException"}', 404), 'NotFoundException: File not found');
    });
    test('falls back to message / detail fields and stringifies non-string errors', () => {
        assert.equal(extractApiErrorMessage('{"message":"bad key"}', 403), 'bad key');
        assert.equal(extractApiErrorMessage('{"detail":"nope"}', 400), 'nope');
        assert.equal(extractApiErrorMessage('{"error":{"code":5}}', 400), '{"code":5}');
        assert.equal(extractApiErrorMessage('"just a string"', 400), 'just a string');
    });
    test('plain text and HTML bodies are cleaned up', () => {
        assert.equal(extractApiErrorMessage('Access   denied\n', 403), 'Access denied');
        assert.equal(extractApiErrorMessage('<p>Bad <b>request</b></p>', 400), 'Bad request');
    });
    test('long messages are truncated with an ellipsis', () => {
        const msg = extractApiErrorMessage('x'.repeat(500), 500, '', 50);
        assert.equal(msg.length, 50);
        assert.ok(msg.endsWith('\u2026'));
    });
    test('empty bodies fall back to the HTTP status', () => {
        assert.equal(extractApiErrorMessage('', 404, 'Not Found'), 'HTTP 404 Not Found');
        assert.equal(extractApiErrorMessage('   ', 502), 'HTTP 502');
        assert.equal(extractApiErrorMessage('', 0), '');
        assert.equal(extractApiErrorMessage('{}', 418), 'HTTP 418');
    });
    test('apiErrorDetails only adds text when there is an error message', () => {
        assert.equal(apiErrorDetails(null), '');
        assert.equal(apiErrorDetails({ errorMessage: '' }), '');
        assert.equal(apiErrorDetails({ errorMessage: 'boom' }), ' Details: boom');
    });
});

describe('common.js loads both as a classic script and as an ES module', () => {
    const commonSource = readRepoFile('common.js');
    const declared = topLevelDeclarations(commonSource).flatMap(d => d.names).filter(n => !n.startsWith('_'));

    test('every top-level declaration is published on HydrusCompanionCommon and re-exported by bg/common.js', () => {
        assert.ok(declared.length > 100);
        assert.deepEqual(Object.keys(globalThis.HydrusCompanionCommon).sort(), [...declared].sort());
        const exported = Object.keys(common).sort();
        assert.deepEqual(exported, [...declared].sort());
        assert.ok(Object.isFrozen(globalThis.HydrusCompanionCommon));
    });

    test('as a classic script its declarations stay plain globals (pages / content script)', () => {
        const context = vm.createContext({ chrome: createChromeMock(), console, setTimeout, clearTimeout });
        vm.runInContext(commonSource, context, { filename: 'common.js' });
        assert.equal(vm.runInContext('typeof FetchXMLHttpRequest', context), 'function');
        assert.equal(vm.runInContext('typeof hc_storage_get', context), 'function');
        assert.equal(vm.runInContext('DEFAULT_API_URL', context), 'http://127.0.0.1:45869');
        assert.equal(vm.runInContext('typeof HydrusCompanionCommon.recreate_menus', context), 'function');
    });

    test('it has no export/import syntax and no importScripts (must stay a valid classic script)', () => {
        assert.doesNotMatch(commonSource, /^\s*(export|import)\s/m);
        assert.doesNotMatch(commonSource, /importScripts\s*\(/);
    });

    test('DEFAULT_BADGE_TITLE uses the manifest version', () => {
        assert.equal(common.DEFAULT_BADGE_TITLE, 'Hydrus Companion 3.2');
    });
});

describe('Hydrus service helpers', () => {
    // /get_services parsing lives in options.js ("Fetch services from Hydrus")
    const options = vm.createContext({});
    vm.runInContext(extractDeclarations('options.js', ['normalizeHydrusServices']), options);
    const normalizeHydrusServices = options.normalizeHydrusServices;

    test('/get_services: modern "services" dict keyed by service key', () => {
        const res = normalizeHydrusServices({
            services: {
                '6c6f63616c2074616773': { name: 'my tags', type: 5, type_pretty: 'local tag service' },
                '7075626c6963207461672072657065': { name: 'public tag repository', type: 0, type_pretty: 'hydrus tag repository' },
                bad: { type: 5 },
            },
            local_tags: [{ name: 'ignored because the dict wins', service_key: 'zzz', type: 5 }],
        });
        assert.deepEqual(JSON.parse(JSON.stringify(res)), [
            { key: '6c6f63616c2074616773', name: 'my tags', type: 5, type_pretty: 'local tag service' },
            { key: '7075626c6963207461672072657065', name: 'public tag repository', type: 0, type_pretty: 'hydrus tag repository' },
        ]);
    });

    test('/get_services: legacy per-category lists, de-duplicated', () => {
        const res = normalizeHydrusServices({
            local_tags: [{ name: 'my tags', service_key: 'aa', type: 5, type_pretty: 'local tag service' }],
            tag_repositories: [{ name: 'PTR', service_key: 'bb', type: 0 }],
            all_known_tags: [{ name: 'all known tags', service_key: 'cc', type: 10 }, { name: 'my tags', service_key: 'aa', type: 5 }],
            version: 80,
        });
        assert.deepEqual(JSON.parse(JSON.stringify(res)).map(s => [s.key, s.name, s.type_pretty]), [
            ['aa', 'my tags', 'local tag service'],
            ['bb', 'PTR', 'type 0'],
            ['cc', 'all known tags', 'type 10'],
        ]);
    });

    test('/get_services: empty or junk responses give an empty list', () => {
        assert.equal(normalizeHydrusServices(null).length, 0);
        assert.equal(normalizeHydrusServices({}).length, 0);
        assert.equal(normalizeHydrusServices({ services: [] }).length, 0);
    });

    // tag service lookup used by the sequential tagger (utilities.js)
    const utilities = vm.createContext({});
    vm.runInContext(extractDeclarations('utilities.js', [
        'parseServiceKeyMappingsForUtilities', 'findTagServiceEntry', 'hasTagServiceWithNameAndCurrentStorageTags',
    ]), utilities);
    const mappings = 'my tags: 6c6f63616c2074616773\nweird: name: with colons: 1234\n\nno colon here';
    const tags = {
        '6c6f63616c2074616773': { name: 'renamed in hydrus', storage_tags: { 0: ['creator:someone'] } },
        legacykey: { name: 'old service', storage_tags: { 1: ['pending'] } },
    };

    test('name/key mappings parse like the options textarea (last colon splits)', () => {
        const parsed = utilities.parseServiceKeyMappingsForUtilities(mappings);
        assert.deepEqual({ ...parsed }, { 'my tags': '6c6f63616c2074616773', 'weird: name: with colons': '1234' });
        assert.deepEqual({ ...utilities.parseServiceKeyMappingsForUtilities(undefined) }, {});
    });

    test('tag services resolve by service key first, then the deprecated name field', () => {
        assert.equal(utilities.findTagServiceEntry(tags, 'my tags', mappings), tags['6c6f63616c2074616773']);
        assert.equal(utilities.findTagServiceEntry(tags, 'old service', mappings), tags.legacykey);
        assert.equal(utilities.findTagServiceEntry(tags, 'missing', mappings), null);
        assert.equal(utilities.findTagServiceEntry(null, 'my tags', mappings), null);
        assert.equal(utilities.hasTagServiceWithNameAndCurrentStorageTags(tags, 'my tags', mappings), true);
        assert.equal(utilities.hasTagServiceWithNameAndCurrentStorageTags(tags, 'old service', mappings), false);
    });

    test('the service worker resolves names to keys the same way (bg/hydrus-api.js)', async () => {
        const api = await import('../bg/hydrus-api.js');
        assert.equal(api.keyForService('my tags', mappings), '6c6f63616c2074616773');
        assert.deepEqual(api.mapNamesToServiceKeys({ 'my tags': ['a'], 'weird: name: with colons': ['b'] }, mappings), {
            '6c6f63616c2074616773': ['a'],
            '1234': ['b'],
        });
    });
});
