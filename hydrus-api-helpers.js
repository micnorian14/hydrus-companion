/*
Hydrus Companion
This file is part of Hydrus Companion and is licensed under the GNU General
Public License, version 3 or (at your option) any later version.
See LICENSE.txt for the full license text.
*/

// Optional helpers for newer Hydrus Client API features, used by the options and
// utilities pages. Request/response formats follow the Hydrus Client API docs
// (docs/developer_api.md, client API version 97):
//   GET /request_new_permissions   -> { "access_key": "<64 hex chars>" }
//   GET /manage_pages/get_pages    -> { "pages": { nested page tree } }
//   GET /add_tags/search_tags      -> { "autocomplete_text": {...}, "tags": [{ "value", "count" }] }
// Nothing here runs on load; requests go through hcRequest() from common.js
// (or an injected function with the same contract, for tests).

// Basic permission identifiers (hydrus/client/ClientAPI.py, CLIENT_API_PERMISSION_*).
const HC_HYDRUS_PERMISSIONS = Object.freeze({
    ADD_URLS: 0,          // import and edit urls
    ADD_FILES: 1,         // import and delete files
    ADD_TAGS: 2,          // edit file tags
    SEARCH_FILES: 3,      // search for and fetch files (also needed by /add_tags/search_tags)
    MANAGE_PAGES: 4,      // manage pages
    MANAGE_HEADERS: 5,    // manage cookies and headers
    MANAGE_DATABASE: 6,
    ADD_NOTES: 7,
    MANAGE_FILE_RELATIONSHIPS: 8,
    EDIT_RATINGS: 9,
    MANAGE_POPUPS: 10,
    EDIT_TIMES: 11,
    COMMIT_PENDING: 12,
    SEE_LOCAL_PATHS: 13
});

// What Hydrus Companion uses: sending URLs, importing files, adding tags, file
// lookups and tag search, the page picker, and sending cookies/headers.
const HC_REQUESTED_PERMISSIONS = Object.freeze([
    HC_HYDRUS_PERMISSIONS.ADD_URLS,
    HC_HYDRUS_PERMISSIONS.ADD_FILES,
    HC_HYDRUS_PERMISSIONS.ADD_TAGS,
    HC_HYDRUS_PERMISSIONS.SEARCH_FILES,
    HC_HYDRUS_PERMISSIONS.MANAGE_PAGES,
    HC_HYDRUS_PERMISSIONS.MANAGE_HEADERS
]);

const HC_PERMISSION_REQUEST_NAME = 'Hydrus Companion';

// Hydrus page types (docs/developer_api.md, /manage_pages/get_pages).
const HC_HYDRUS_PAGE_TYPES = Object.freeze({
    1: 'gallery downloader',
    2: 'simple downloader',
    3: 'hard drive import',
    5: 'petitions',
    6: 'file search',
    7: 'url downloader',
    8: 'duplicates',
    9: 'watcher',
    10: 'page of pages'
});
const HC_HYDRUS_PAGE_OF_PAGES = 10;
const HC_HYDRUS_PAGE_URL_DOWNLOADER = 7;
const HC_HYDRUS_PAGE_WATCHER = 9;
// Pages that /add_urls/add_url can send to by destination_page_name. Hydrus only
// routes URLs into url downloader ("url import") pages, or watcher pages for
// watchable thread URLs (ClientGUI.py, _ImportURL). It cannot add a query to a
// gallery downloader page (page type 1), so those are not offered.
const HC_HYDRUS_TARGETABLE_PAGE_TYPES = Object.freeze([HC_HYDRUS_PAGE_URL_DOWNLOADER, HC_HYDRUS_PAGE_WATCHER]);

function hcTrimApiUrl(apiurl) {
    let url = String(apiurl || '').trim();
    while (url.slice(-1) === '/') url = url.slice(0, -1);
    return url;
}

function hcHydrusRequestFn(requestFn) {
    if (typeof requestFn === 'function') return requestFn;
    if (typeof hcRequest === 'function') return hcRequest;
    throw new Error('hcRequest is not available');
}

// Turn an hcRequest() result that failed into one readable sentence.
function hcDescribeHydrusFailure(response, what) {
    if (!response) return 'No response from Hydrus while ' + what + '.';
    if (response.timedOut) return 'Timed out while ' + what + '.';
    if (response.networkError) {
        return 'Could not reach Hydrus while ' + what + (response.errorMessage ? ' (' + response.errorMessage + ')' : '') +
            '. Check the API URL and that Hydrus is running with the Client API enabled.';
    }
    const detail = typeof extractApiErrorMessage === 'function'
        ? extractApiErrorMessage(response.text, response.status, response.statusText)
        : (response.errorMessage || '');
    return 'Hydrus returned HTTP ' + response.status + ' while ' + what + (detail ? ': ' + detail : '.');
}

// --- /request_new_permissions ---------------------------------------------------

function hcBuildRequestNewPermissionsUrl(apiurl, name = HC_PERMISSION_REQUEST_NAME, permissions = HC_REQUESTED_PERMISSIONS) {
    return hcTrimApiUrl(apiurl) + '/request_new_permissions?name=' + encodeURIComponent(name) +
        '&basic_permissions=' + encodeURIComponent(JSON.stringify(Array.from(permissions)));
}

// -> { ok: true, accessKey } or { ok: false, message }
function hcParseRequestNewPermissionsResponse(response) {
    if (!response || !response.ok) {
        let message = hcDescribeHydrusFailure(response, 'requesting a new API key');
        if (response && response.status === 409) {
            message += ' Open the "add from api request" dialog in Hydrus first, then try again.';
        }
        return { ok: false, message: message };
    }
    const key = response.json && response.json.access_key;
    if (typeof key !== 'string' || !/^[0-9a-f]{64}$/i.test(key)) {
        return { ok: false, message: 'Hydrus answered, but the response did not contain a valid access key.' };
    }
    return { ok: true, accessKey: key.toLowerCase() };
}

async function hcRequestNewHydrusApiKey(apiurl, requestFn, timeout = 15000) {
    if (!hcTrimApiUrl(apiurl)) return { ok: false, message: 'Set the API URL first.' };
    const response = await hcHydrusRequestFn(requestFn)({
        url: hcBuildRequestNewPermissionsUrl(apiurl),
        timeout: timeout
    });
    return hcParseRequestNewPermissionsResponse(response);
}

// Replace entry idx of a comma separated per-client list ("key1, key2"), padding with
// empty entries if the list is shorter. Used to put a new key in the right client slot.
function hcReplaceListEntry(listText, idx, value) {
    const parts = String(listText || '').split(',').map(s => s.trim());
    if (parts.length === 1 && parts[0] === '') parts.length = 0;
    while (parts.length <= idx) parts.push('');
    parts[idx] = value;
    return parts.join(', ');
}

// --- /manage_pages/get_pages ----------------------------------------------------

// Flatten the nested page tree into a list of media pages (pages that hold files),
// skipping the 'page of pages' notebooks. Each entry has the notebook path to it.
function hcFlattenHydrusPages(root) {
    const out = [];
    const walk = (node, path, isRoot) => {
        if (!node || typeof node !== 'object') return;
        const children = Array.isArray(node.pages) ? node.pages : null;
        const isContainer = node.page_type === HC_HYDRUS_PAGE_OF_PAGES || node.is_media_page === false || children !== null;
        if (isContainer) {
            const childPath = isRoot || typeof node.name !== 'string' ? path : path.concat([node.name]);
            for (const child of children || []) walk(child, childPath, false);
            return;
        }
        if (typeof node.name !== 'string') return;
        out.push({
            name: node.name,
            pageKey: typeof node.page_key === 'string' ? node.page_key : '',
            pageType: node.page_type,
            typeLabel: HC_HYDRUS_PAGE_TYPES[node.page_type] || ('page type ' + node.page_type),
            path: path.slice(),
            selected: node.selected === true
        });
    };
    walk(root && root.pages && !Array.isArray(root.pages) ? root.pages : root, [], true);
    return out;
}

function hcFilterTargetableHydrusPages(pages) {
    return pages.filter(p => HC_HYDRUS_TARGETABLE_PAGE_TYPES.includes(p.pageType));
}

// Unique page names, in tree order (Hydrus matches destination_page_name by name).
function hcUniqueHydrusPageNames(pages) {
    const seen = new Set();
    const names = [];
    for (const p of pages) {
        const name = p.name.trim();
        if (name && !seen.has(name)) {
            seen.add(name);
            names.push(name);
        }
    }
    return names;
}

// -> { ok: true, pages (all media pages), targetable } or { ok: false, message }
async function hcFetchHydrusPages(apiurl, apikey, requestFn, timeout = 15000) {
    if (!hcTrimApiUrl(apiurl) || !apikey) return { ok: false, message: 'Set the API URL and API access key first.' };
    const response = await hcHydrusRequestFn(requestFn)({
        url: hcTrimApiUrl(apiurl) + '/manage_pages/get_pages',
        headers: { 'Hydrus-Client-API-Access-Key': apikey },
        timeout: timeout
    });
    if (!response || !response.ok) {
        let message = hcDescribeHydrusFailure(response, 'reading the open pages');
        if (response && (response.status === 401 || response.status === 403)) {
            message += ' The API key needs the "manage pages" permission.';
        }
        return { ok: false, message: message };
    }
    if (!response.json || typeof response.json.pages !== 'object' || response.json.pages === null) {
        return { ok: false, message: 'Hydrus answered, but the response did not contain a page list.' };
    }
    const pages = hcFlattenHydrusPages(response.json.pages);
    return { ok: true, pages: pages, targetable: hcFilterTargetableHydrusPages(pages) };
}

// --- /add_tags/search_tags ------------------------------------------------------

function hcBuildSearchTagsUrl(apiurl, search, options = {}) {
    let url = hcTrimApiUrl(apiurl) + '/add_tags/search_tags?search=' + encodeURIComponent(search);
    if (options.tagServiceKey) url += '&tag_service_key=' + encodeURIComponent(options.tagServiceKey);
    if (options.tagDisplayType === 'display' || options.tagDisplayType === 'storage') {
        url += '&tag_display_type=' + options.tagDisplayType;
    }
    return url;
}

// -> [{ value, count }], highest count first, at most limit entries.
function hcParseSearchTagsResponse(json, limit = 20) {
    if (!json || !Array.isArray(json.tags)) return [];
    const tags = [];
    for (const t of json.tags) {
        if (!t || typeof t.value !== 'string' || t.value.length === 0) continue;
        tags.push({ value: t.value, count: Number.isFinite(t.count) ? t.count : 0 });
    }
    tags.sort((a, b) => b.count - a.count);
    return tags.slice(0, limit);
}

// -> { ok: true, tags } or { ok: false, status, permissionDenied, message }. Never throws.
async function hcSearchHydrusTags(apiurl, apikey, search, options = {}, requestFn) {
    const query = String(search || '').trim();
    if (!query || !hcTrimApiUrl(apiurl) || !apikey) return { ok: true, tags: [] };
    let response;
    try {
        response = await hcHydrusRequestFn(requestFn)({
            url: hcBuildSearchTagsUrl(apiurl, query, options),
            headers: { 'Hydrus-Client-API-Access-Key': apikey },
            timeout: options.timeout || 5000
        });
    } catch (error) {
        return { ok: false, status: 0, permissionDenied: false, message: String(error && error.message ? error.message : error) };
    }
    if (!response || !response.ok) {
        const status = response ? response.status : 0;
        return {
            ok: false,
            status: status,
            permissionDenied: status === 401 || status === 403 || status === 419,
            message: hcDescribeHydrusFailure(response, 'searching tags')
        };
    }
    return { ok: true, tags: hcParseSearchTagsResponse(response.json, options.limit) };
}

// Map a tag service name to its hex key using "name: key" mapping lines.
function hcTagServiceKeyForName(serviceKeyMappings, name) {
    const wanted = String(name || '').trim();
    if (!wanted) return '';
    for (let line of String(serviceKeyMappings || '').split('\n')) {
        line = line.trim();
        if (!line || line.indexOf(':') === -1) continue;
        const parts = line.split(':');
        const key = parts.pop().trim();
        if (parts.join(':').trim() === wanted) return key;
    }
    return '';
}

// --- Domain based page routing ---------------------------------------------------
//
// %DOMAIN% in the default page name or in a menu action's target_page_name is
// replaced by the hostname of the URL being sent (lowercased, leading "www."
// removed), and the optional "auto-match open pages by domain" setting picks an
// open url downloader / watcher page whose name matches the site. These are pure
// helpers; the service worker (bg/page-routing.js) does the get_pages call.

const HC_DOMAIN_PLACEHOLDER = '%DOMAIN%';
// Page names that are too generic to auto-match a site by substring.
const HC_GENERIC_PAGE_NAMES = Object.freeze([
    'www', 'com', 'net', 'org', 'http', 'https', 'url', 'urls', 'import', 'imports',
    'url import', 'url imports', 'downloader', 'watcher', 'gallery', 'files', 'new page'
]);
// Second-level labels used under country code TLDs (example.co.uk, example.com.au, ...).
const HC_COMMON_SECOND_LEVEL_LABELS = Object.freeze(['co', 'com', 'net', 'org', 'ne', 'or', 'ac', 'go', 'gov', 'edu']);

// Hostname of a URL, lowercased, without a leading "www." or a trailing dot.
// '' for anything without a hostname (invalid URLs, data:, blob:, file: ...).
function hcHostnameForUrl(url) {
    let host = '';
    try {
        host = new URL(String(url || '').trim()).hostname;
    } catch (e) {
        return '';
    }
    host = String(host || '').toLowerCase().replace(/\.+$/, '');
    if (host.startsWith('www.') && host.length > 4) host = host.slice(4);
    return host;
}

// Registrable ("base") domain of a hostname, approximated without a public suffix
// list: the last two labels, or three for example.co.uk style names.
// -> { domain: 'examplegallery.org', label: 'examplegallery' } (empty strings if none)
function hcBaseDomainForHost(host) {
    const h = String(host || '').toLowerCase();
    if (!h || /^[\d.]+$/.test(h) || h.indexOf(':') !== -1) return { domain: h, label: h };
    const labels = h.split('.').filter(Boolean);
    if (labels.length < 2) return { domain: h, label: h };
    let take = 2;
    const tld = labels[labels.length - 1];
    const sld = labels[labels.length - 2];
    if (labels.length >= 3 && tld.length === 2 && HC_COMMON_SECOND_LEVEL_LABELS.includes(sld)) take = 3;
    const domainLabels = labels.slice(-take);
    return { domain: domainLabels.join('.'), label: domainLabels[0] };
}

function hcHasDomainPlaceholder(name) {
    return typeof name === 'string' && /%domain%/i.test(name);
}

// Replace %DOMAIN% (any case) with the URL's hostname. Names without the
// placeholder are returned unchanged. Returns '' when the name has the
// placeholder but the URL has no hostname, so the caller can leave the page
// name out and let Hydrus use its default page.
function hcExpandDomainPlaceholder(name, url) {
    if (typeof name !== 'string') return '';
    if (!hcHasDomainPlaceholder(name)) return name;
    const host = hcHostnameForUrl(url);
    if (!host) return '';
    return name.replace(/%domain%/gi, host).trim();
}

function hcNormalizePageName(name) {
    return String(name || '').trim().toLowerCase();
}

// Best open url downloader / watcher page for a URL, by page name:
//   1. the full hostname ("sub.examplegallery.org", "artsite.test")
//   2. the base domain or its name ("examplegallery.org", "examplegallery", "artsite")
//   3. a page name (3+ characters) contained in the hostname ("example",
//      "sub.example", "tags"), longest name first
// Within a step url downloader pages win over watchers, then longer names, then
// tree order. Very short or generic names ("a", "url import") never match by
// substring. pages: entries from hcFlattenHydrusPages(). -> page or null.
function hcFindMatchingPageForUrl(url, pages) {
    const host = hcHostnameForUrl(url);
    if (!host || !Array.isArray(pages)) return null;
    const base = hcBaseDomainForHost(host);
    const candidates = [];
    pages.forEach((page, index) => {
        if (!page || typeof page.name !== 'string') return;
        if (!HC_HYDRUS_TARGETABLE_PAGE_TYPES.includes(page.pageType)) return;
        const name = hcNormalizePageName(page.name);
        if (!name) return;
        let tier = 0;
        if (name === host) tier = 1;
        else if (name === base.domain || name === base.label) tier = 2;
        else if (name.length >= 3 && !HC_GENERIC_PAGE_NAMES.includes(name) && host.indexOf(name) !== -1) tier = 3;
        if (tier) candidates.push({ page, tier, name, index });
    });
    if (candidates.length === 0) return null;
    candidates.sort((a, b) =>
        (a.tier - b.tier) ||
        ((a.page.pageType === HC_HYDRUS_PAGE_URL_DOWNLOADER ? 0 : 1) - (b.page.pageType === HC_HYDRUS_PAGE_URL_DOWNLOADER ? 0 : 1)) ||
        (b.name.length - a.name.length) ||
        (a.index - b.index));
    return candidates[0].page;
}

// Decide the destination_page_name for one URL. -> page name, or null to leave
// destination_page_name out (Hydrus then uses its default "url import" page).
//   configuredName: the page name from the action (target_page) or the default page setting
//   explicit:       true when the menu action chose its own page (target_page set);
//                   auto-matching never overrides that
//   autoMatch:      the "auto-match open pages by domain" setting
//   pages:          open Hydrus pages (hcFlattenHydrusPages), or null if unknown
function hcChooseDestinationPage({ url, configuredName, explicit = false, autoMatch = false, pages = null } = {}) {
    if (!explicit && autoMatch && Array.isArray(pages)) {
        const match = hcFindMatchingPageForUrl(url, pages);
        if (match) return match.name;
    }
    if (typeof configuredName !== 'string' || configuredName === '') return null;
    const expanded = hcExpandDomainPlaceholder(configuredName, url);
    return expanded === '' ? null : expanded;
}

// Lets the service worker (an ES module) import this classic script, see
// bg/page-routing.js. Pages load it with a <script> tag and use the names directly.
globalThis.HydrusCompanionApiHelpers = Object.freeze({
    HC_HYDRUS_PAGE_TYPES,
    HC_HYDRUS_TARGETABLE_PAGE_TYPES,
    HC_DOMAIN_PLACEHOLDER,
    hcTrimApiUrl,
    hcFlattenHydrusPages,
    hcFilterTargetableHydrusPages,
    hcFetchHydrusPages,
    hcHostnameForUrl,
    hcBaseDomainForHost,
    hcHasDomainPlaceholder,
    hcExpandDomainPlaceholder,
    hcFindMatchingPageForUrl,
    hcChooseDestinationPage
});
