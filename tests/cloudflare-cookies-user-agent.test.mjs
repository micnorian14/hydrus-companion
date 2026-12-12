// Tests for the Cloudflare 403 / User-Agent troubleshooting aids: the cf_clearance tip on
// manual cookie sends (bg/cookies.js), the WarnCloudflareCookies option wiring, and
// set_user_agent's domain = "current_base" (bg/hydrus-api.js).
// fetch() is mocked: no HTTP server, no sockets, no firewall prompts.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createChromeMock, trackProcessErrors, tick } from './helpers/chrome-mock.mjs';
import { readRepoFile } from './helpers/extract.mjs';

const API = 'http://127.0.0.1:45869';
const KEY = 'c'.repeat(64);
const tabs = [{ id: 7, url: 'https://sub.example.com/post/1', title: 'Example', active: true, index: 0, windowId: 1 }];
const chrome = createChromeMock({ sync: { APIURL: API, APIKey: KEY }, tabs });
globalThis.chrome = chrome;
const common = await import('../bg/common.js');
const cookies = await import('../bg/cookies.js');
const hydrusApi = await import('../bg/hydrus-api.js');
const { hasCloudflareClearanceCookie, send_cookies, cookieSendSuccessMessage, CLOUDFLARE_COOKIE_TIP } = cookies;
const { resolveUserAgentDomain, set_user_agent } = hydrusApi;

const realFetch = globalThis.fetch;
let fetchCalls;
function mockFetch(status = 200) {
    fetchCalls = [];
    globalThis.fetch = async (url, options) => {
        fetchCalls.push({ url: String(url), options });
        return new Response('{}', { status, headers: { 'Content-Type': 'application/json' } });
    };
}
// Wait until the mocked chrome / fetch calls stop (timers are coarse on some platforms).
async function settle() {
    let last = -1;
    let stable = 0;
    for (let i = 0; i < 100 && stable < 4; i++) {
        await tick(20);
        const n = chrome.calls.length + fetchCalls.length;
        stable = n === last ? stable + 1 : 0;
        last = n;
    }
}
const notifications = () => chrome.calls.filter(c => c[0] === 'notifications.create').map(c => c[2]);

let processErrors;
beforeEach(() => {
    processErrors = trackProcessErrors();
    chrome.calls.length = 0;
    delete chrome.storage.sync.data.WarnCloudflareCookies;
    tabs[0].url = 'https://sub.example.com/post/1';
    mockFetch();
});
afterEach(() => {
    globalThis.fetch = realFetch;
    processErrors.stop();
    assert.deepEqual(processErrors.errors, [], 'no uncaught exceptions or unhandled rejections');
});

const TUPLE_CF = ['cf_clearance', 'abc', '.example.com', '/', 1900000000];
const TUPLE_OTHER = ['session', 'x', '.example.com', '/', 1900000000];

describe('hasCloudflareClearanceCookie', () => {
    test('finds cf_clearance in the tuple format used by send_cookies', () => {
        assert.equal(hasCloudflareClearanceCookie([TUPLE_OTHER, TUPLE_CF]), true);
    });
    test('finds cf_clearance in the object format', () => {
        assert.equal(hasCloudflareClearanceCookie([{ name: 'a' }, { name: 'cf_clearance', value: 'v' }]), true);
    });
    test('ignores the case of the cookie name', () => {
        assert.equal(hasCloudflareClearanceCookie([['CF_Clearance', 'v']]), true);
        assert.equal(hasCloudflareClearanceCookie([{ name: 'Cf_CLEARANCE' }]), true);
    });
    test('false for other cookies, similar names, empty lists and bad input', () => {
        assert.equal(hasCloudflareClearanceCookie([TUPLE_OTHER, { name: 'cf_bm' }, ['x_cf_clearance', 'v'], ['cf_clearance_2', 'v']]), false);
        assert.equal(hasCloudflareClearanceCookie([]), false);
        assert.equal(hasCloudflareClearanceCookie(undefined), false);
        assert.equal(hasCloudflareClearanceCookie(null), false);
        assert.equal(hasCloudflareClearanceCookie('cf_clearance'), false);
        assert.equal(hasCloudflareClearanceCookie([null, undefined, 5, [], [5], {}, { name: 5 }]), false);
    });
    test("only a cookie's name counts, not its value", () => {
        assert.equal(hasCloudflareClearanceCookie([['session', 'cf_clearance']]), false);
    });
});

describe('WarnCloudflareCookies option', () => {
    test('defaults to true in common.js and is re-exported to the service worker', () => {
        assert.equal(common.DEFAULT_WARN_CLOUDFLARE_COOKIES, true);
        assert.equal(globalThis.HydrusCompanionCommon.DEFAULT_WARN_CLOUDFLARE_COOKIES, true);
    });
    test('the options page loads, saves, exports and imports it like the other cookie options', () => {
        assert.match(readRepoFile('options.html'), /<input type="checkbox" id="WarnCloudflareCookies">/);
        const js = readRepoFile('options.js');
        // save_options(), the defaults used by get_all_options() (export / import), and restore_options()
        assert.match(js, /WarnCloudflareCookies: document\.getElementById\('WarnCloudflareCookies'\)\.checked/);
        assert.match(js, /WarnCloudflareCookies: DEFAULT_WARN_CLOUDFLARE_COOKIES/);
        assert.match(js, /getElementById\('WarnCloudflareCookies'\)\.checked = items\.WarnCloudflareCookies/);
    });
    test('the options page and the help pages carry the troubleshooting guide', () => {
        const options = readRepoFile('options.html');
        assert.match(options, /<details class="hc-tip">[\s\S]*Getting 403 errors after sending cookies/);
        assert.match(options, /curl_cffi/);
        const reference = readRepoFile('help_reference.html');
        assert.match(reference, /Troubleshooting Cloudflare 403 errors/);
        assert.match(reference, /domain = "current_base"/);
        assert.match(readRepoFile('help_changelog.html'), /current_base/);
    });
    test('the tip styling only uses the shared palette variables', () => {
        const css = readRepoFile('ui-theme.css');
        const block = css.slice(css.indexOf('.hc-tip {'), css.indexOf('.hc-helper-list {'));
        assert.ok(block.length > 0);
        assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i, 'no hard-coded colors, so dark and light mode both work');
        assert.match(block, /var\(--hc-surface-2\)/);
    });
});

describe('cookieSendSuccessMessage', () => {
    test('adds the tip only for Hydrus, with the option on, and with cf_clearance present', () => {
        const plain = 'Cookies were successfully sent to Hydrus.';
        assert.equal(cookieSendSuccessMessage('hydrus', 'Hydrus', [TUPLE_CF], true), plain + ' ' + CLOUDFLARE_COOKIE_TIP);
        assert.equal(cookieSendSuccessMessage('hydrus', 'Hydrus', [TUPLE_CF], false), plain);
        assert.equal(cookieSendSuccessMessage('hydrus', 'Hydrus', [TUPLE_OTHER], true), plain);
        assert.equal(cookieSendSuccessMessage('hydownloader', 'hydownloader', [TUPLE_CF], true), 'Cookies were successfully sent to hydownloader.');
    });
    test('the tip is a single line that points at Options and Help', () => {
        assert.doesNotMatch(CLOUDFLARE_COOKIE_TIP, /\n/);
        assert.match(CLOUDFLARE_COOKIE_TIP, /cf_clearance/);
        assert.match(CLOUDFLARE_COOKIE_TIP, /403/);
        assert.match(CLOUDFLARE_COOKIE_TIP, /Options or Help/);
    });
});

describe('send_cookies: manual send vs callback', () => {
    test('a manual send with cf_clearance appends the tip to the success notification', async () => {
        send_cookies({ api: 'hydrus' }, [TUPLE_OTHER, TUPLE_CF]);
        await settle();
        assert.equal(fetchCalls.length, 1);
        assert.equal(fetchCalls[0].url, API + '/manage_cookies/set_cookies');
        const [n] = notifications();
        assert.equal(n.message, 'Cookies were successfully sent to Hydrus. ' + CLOUDFLARE_COOKIE_TIP);
        assert.match(n.message, /^Cookies were successfully sent to Hydrus\. Note: Cloudflare cf_clearance cookies can still return 403/);
    });
    test('a manual send without cf_clearance keeps the plain message', async () => {
        send_cookies({ api: 'hydrus' }, [TUPLE_OTHER]);
        await settle();
        assert.deepEqual(notifications().map(n => n.message), ['Cookies were successfully sent to Hydrus.']);
    });
    test('turning WarnCloudflareCookies off removes the tip', async () => {
        chrome.storage.sync.data.WarnCloudflareCookies = false;
        send_cookies({ api: 'hydrus' }, [TUPLE_CF]);
        await settle();
        assert.deepEqual(notifications().map(n => n.message), ['Cookies were successfully sent to Hydrus.']);
    });
    test('automatic / preemptive sends (with a callback) never notify or show the tip', async () => {
        const results = [];
        send_cookies({ api: 'hydrus' }, [TUPLE_CF], ok => results.push(ok));
        await settle();
        assert.deepEqual(results, [true]);
        assert.deepEqual(notifications(), []);
    });
    test('a failed manual send reports the error without the tip', async () => {
        mockFetch(500);
        send_cookies({ api: 'hydrus' }, [TUPLE_CF]);
        await settle();
        const [n] = notifications();
        assert.match(n.message, /^Failed to send cookies to Hydrus \(status: 500\)/);
        assert.doesNotMatch(n.message, /cf_clearance/);
    });
});

describe('resolveUserAgentDomain', () => {
    test('missing, null or "all" -> null (global fallback user agent)', () => {
        assert.equal(resolveUserAgentDomain(undefined, 'https://sub.example.com/'), null);
        assert.equal(resolveUserAgentDomain(null, 'https://sub.example.com/'), null);
        assert.equal(resolveUserAgentDomain('all', undefined), null);
    });
    test('"current" -> hostname of the tab', () => {
        assert.equal(resolveUserAgentDomain('current', 'https://sub.example.com/a?b=c'), 'sub.example.com');
        assert.equal(resolveUserAgentDomain('current', 'http://Example.ORG:8080/x'), 'example.org');
        assert.equal(resolveUserAgentDomain('current', 'https://www.example.org/'), 'www.example.org');
    });
    test('"current_base" strips subdomains', () => {
        assert.equal(resolveUserAgentDomain('current_base', 'https://sub.example.com/a'), 'example.com');
        assert.equal(resolveUserAgentDomain('current_base', 'https://www.example.org/'), 'example.org');
        assert.equal(resolveUserAgentDomain('current_base', 'https://a.b.c.example.com/'), 'example.com');
    });
    test('"current_base" keeps the apex domain and handles co.uk style suffixes', () => {
        assert.equal(resolveUserAgentDomain('current_base', 'https://example.com/'), 'example.com');
        assert.equal(resolveUserAgentDomain('current_base', 'https://a.b.example.co.uk/'), 'example.co.uk');
        assert.equal(resolveUserAgentDomain('current_base', 'https://gallery.example.com.au/x'), 'example.com.au');
    });
    test('"current_base" leaves IP addresses and single-label hosts alone', () => {
        assert.equal(resolveUserAgentDomain('current_base', 'http://192.168.1.20:8000/'), '192.168.1.20');
        assert.equal(resolveUserAgentDomain('current_base', 'http://127.0.0.1/'), '127.0.0.1');
        assert.equal(resolveUserAgentDomain('current_base', 'http://localhost:3000/'), 'localhost');
        assert.equal(resolveUserAgentDomain('current_base', 'http://[::1]:3000/'), '[::1]');
    });
    test('"current" and "current_base" are undefined without a valid http(s) tab URL', () => {
        for (const option of ['current', 'current_base']) {
            for (const url of [undefined, null, '', 'not a url', 'chrome://extensions/', 'about:blank', 'file:///tmp/a.html', 'data:text/plain,hi']) {
                assert.equal(resolveUserAgentDomain(option, url), undefined, option + ' ' + String(url));
            }
        }
    });
    test('any other string is used verbatim', () => {
        assert.equal(resolveUserAgentDomain('gallery.example.org', 'https://sub.example.com/'), 'gallery.example.org');
        assert.equal(resolveUserAgentDomain('Example.COM', undefined), 'Example.COM');
    });
    test('an empty or non-string domain never turns into a global change', () => {
        assert.equal(resolveUserAgentDomain('', 'https://example.com/'), undefined);
        assert.equal(resolveUserAgentDomain('  ', 'https://example.com/'), undefined);
        assert.equal(resolveUserAgentDomain(5, 'https://example.com/'), undefined);
    });
});

describe('set_user_agent', () => {
    const uaCalls = () => fetchCalls.filter(c => c.url === API + '/manage_headers/set_headers');
    const body = (call) => JSON.parse(call.options.body);

    test('domain = "current_base" with an empty user_agent resets the base domain to the Hydrus default', async () => {
        set_user_agent({ action: 'set_user_agent', domain: 'current_base', user_agent: '' });
        await settle();
        assert.equal(uaCalls().length, 1);
        const sent = body(uaCalls()[0]);
        assert.equal(sent.domain, 'example.com');
        assert.equal(sent.headers['User-Agent'].value, 'Mozilla/5.0 (compatible; Hydrus Client)');
        assert.match(notifications()[0].message, /for example\.com set to: <Hydrus default>/);
    });
    test('domain = "current" still uses the full hostname', async () => {
        set_user_agent({ action: 'set_user_agent', domain: 'current', user_agent: 'Test UA' });
        await settle();
        const sent = body(uaCalls()[0]);
        assert.equal(sent.domain, 'sub.example.com');
        assert.equal(sent.headers['User-Agent'].value, 'Test UA');
    });
    test('no domain and "all" set the global fallback; a custom domain is used as written', async () => {
        set_user_agent({ action: 'set_user_agent', user_agent: 'Test UA' });
        set_user_agent({ action: 'set_user_agent', domain: 'all', user_agent: 'Test UA' });
        set_user_agent({ action: 'set_user_agent', domain: 'gallery.example.org', user_agent: 'Test UA' });
        await settle();
        assert.deepEqual(uaCalls().map(c => String(body(c).domain)).sort(), ['gallery.example.org', 'null', 'null']);
    });
    test('"current" / "current_base" on a non-http(s) tab shows a clear error and sends nothing', async () => {
        tabs[0].url = 'chrome://extensions/';
        set_user_agent({ action: 'set_user_agent', domain: 'current_base', user_agent: '' });
        set_user_agent({ action: 'set_user_agent', domain: 'current', user_agent: '' });
        await settle();
        assert.equal(uaCalls().length, 0);
        const messages = notifications().map(n => n.message);
        assert.equal(messages.length, 2);
        assert.match(messages[0], /"current_base" needs an active tab with an http\(s\) page/);
        assert.match(messages[1], /"current" needs an active tab with an http\(s\) page/);
    });
    test('a tab without a url is handled the same way', async () => {
        delete tabs[0].url;
        set_user_agent({ action: 'set_user_agent', domain: 'current_base' });
        await settle();
        assert.equal(uaCalls().length, 0);
        assert.equal(notifications().length, 1);
    });
});

describe('set_user_agent menu validation and default menu', () => {
    test('options.js only requires domain to be a string, so "current_base" is accepted', () => {
        const js = readRepoFile('options.js');
        const start = js.indexOf("item.action == 'set_user_agent'");
        const block = js.slice(start, start + 600);
        assert.match(block, /typeof item\.domain != 'string'/);
        assert.doesNotMatch(block, /'current'/);
    });
    test('the default menu has a valid reset-user-agent popup button for new installs', () => {
        const menu = JSON.parse(common.DEFAULT_MENU_CONFIG);
        const item = menu.find(m => m.id === 'reset_user_agent_current_site');
        assert.ok(item);
        assert.equal(item.action, 'set_user_agent');
        assert.equal(item.domain, 'current_base');
        assert.equal(item.user_agent, '');
        assert.deepEqual(item.contexts, ['popup']);
        assert.ok(common.action_to_contexts.set_user_agent.includes('popup'));
    });
});
