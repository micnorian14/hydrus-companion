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
// Pages that /add_urls/add_url can send to by destination_page_name: Hydrus picks a
// url downloader, watcher or gallery downloader page depending on the URL.
const HC_HYDRUS_TARGETABLE_PAGE_TYPES = Object.freeze([7, 9, 1]);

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
