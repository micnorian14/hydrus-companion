/*
Hydrus Companion
This file is part of Hydrus Companion and is licensed under the GNU General
Public License, version 3 or (at your option) any later version.
See LICENSE.txt for the full license text.
*/

// Domain based Hydrus page routing for the MV3 service worker (native ES module).
// Expands %DOMAIN% in page names and, when "auto-match open pages by domain" is
// on, picks an open url downloader / watcher page whose name matches the site of
// the URL being sent. The matching rules live in hydrus-api-helpers.js (shared
// with the options page); this module adds a short /manage_pages/get_pages cache
// so multi-tab and bulk sends do not ask Hydrus for its pages once per URL.
// Page lookup problems never stop a download: it falls back to the default page.

import '../hydrus-api-helpers.js';
import { hcRequest } from './common.js';

const helpers = globalThis.HydrusCompanionApiHelpers;
if (!helpers) throw new Error('hydrus-api-helpers.js did not register globalThis.HydrusCompanionApiHelpers');

export const {
    hcHostnameForUrl,
    hcBaseDomainForHost,
    hcHasDomainPlaceholder,
    hcExpandDomainPlaceholder,
    hcFindMatchingPageForUrl,
    hcChooseDestinationPage,
    hcFetchHydrusPages,
} = helpers;

export const OPEN_PAGES_CACHE_MS = 5000;
// get_pages is a quick call; never hold a download back for long because of it.
export const OPEN_PAGES_TIMEOUT_MS = 5000;

const openPagesCache = new Map(); // apiUrl + key -> { time, promise }

export function clearOpenPagesCache() {
    openPagesCache.clear();
}

// -> { ok: true, pages } or { ok: false, message }. Never rejects. Results (and
// failures) are reused for OPEN_PAGES_CACHE_MS per API URL + access key, and
// concurrent callers share one request.
export function getOpenHydrusPagesCached(apiUrl, apiKey, { timeout = OPEN_PAGES_TIMEOUT_MS, requestFn = hcRequest, now = Date.now } = {}) {
    const cacheKey = String(apiUrl) + '\n' + String(apiKey);
    const time = now();
    const cached = openPagesCache.get(cacheKey);
    if (cached && time - cached.time < OPEN_PAGES_CACHE_MS) return cached.promise;
    const promise = Promise.resolve()
        .then(() => hcFetchHydrusPages(apiUrl, apiKey, requestFn, timeout))
        .then(result => (result && result.ok ? { ok: true, pages: result.pages } : { ok: false, message: result ? result.message : 'no result' }))
        .catch(error => ({ ok: false, message: String(error && error.message ? error.message : error) }));
    openPagesCache.set(cacheKey, { time, promise });
    return promise;
}

// A menu action that sets target_page (name, template, ask or new) chose its own
// page; auto-matching only replaces the default page.
export function actionHasExplicitTargetPage(action) {
    return !!action && Object.prototype.hasOwnProperty.call(action, 'target_page') &&
        action.target_page !== 'default' && action.target_page !== '' && action.target_page != null;
}

function lookupTimeout(networkTimeout) {
    const t = Number(networkTimeout);
    return t > 0 ? Math.min(t, OPEN_PAGES_TIMEOUT_MS) : OPEN_PAGES_TIMEOUT_MS;
}

// Final destination_page_name for one URL, or null to leave it out (Hydrus then
// uses its default page). Never rejects.
//   tagPageData.destination_page_name: what the content script resolved from the
//     action's target_page or the default page setting
//   options: { api: 'hydrus' | 'hydownloader', autoMatch, requestFn, now }
export async function resolveDestinationPageName(url, action, tagPageData, credentials, options = {}) {
    const configuredName = tagPageData && typeof tagPageData.destination_page_name === 'string'
        ? tagPageData.destination_page_name : undefined;
    const explicit = actionHasExplicitTargetPage(action);
    const api = options.api || 'hydrus';
    let pages = null;
    try {
        if (api === 'hydrus' && options.autoMatch && !explicit && credentials && credentials.APIURL && credentials.APIKey && hcHostnameForUrl(url)) {
            const result = await getOpenHydrusPagesCached(credentials.APIURL, credentials.APIKey, {
                timeout: lookupTimeout(credentials.NetworkTimeout),
                requestFn: options.requestFn || hcRequest,
                now: options.now || Date.now
            });
            if (result.ok) pages = result.pages;
        }
        return hcChooseDestinationPage({ url, configuredName, explicit, autoMatch: !!options.autoMatch, pages });
    } catch (error) {
        console.log('Hydrus Companion: page routing failed, using the default page', error);
        try {
            return hcChooseDestinationPage({ url, configuredName, explicit, autoMatch: false, pages: null });
        } catch (e) {
            return configuredName ? configuredName : null;
        }
    }
}
