/*
Hydrus Companion
Copyright (C) 2019  prkc

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

// Reverse image search: IQDB / IQDB 3D / SauceNAO lookups that send results to Hydrus, and simple lookups that open search sites (TinEye, Google Lens, Yandex, trace.moe, Twibooru, kheina, ...).
// Part of the MV3 service worker (native ES module, no build step).

import {
    DEFAULT_IQDB3_SIMILARITY,
    DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
    DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
    DEFAULT_IQDB_SIMILARITY,
    DEFAULT_LOOKUP_NETWORK_TIMEOUT,
    DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS,
    DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT,
    DEFAULT_SAUCENAO_SIMILARITY,
    FetchXMLHttpRequest,
    extension_prefix,
    format_params,
    hc_storage_get,
    replaceAll,
} from './common.js';
import { customConfirm, notify_error, notify_succ } from './notify.js';
import { remove_arr_dupes } from './util.js';
import { withOffscreenDocument } from './offscreen.js';
import {
    download_url,
    get_tag_page_data_as_needed,
    resolve_redirect_and_download_url,
} from './hydrus-actions.js';

export function get_final_original_urls(action, url, tab_urls_titles)
{
  if(action.hasOwnProperty('prefer_tab_url') && tab_urls_titles.length > 0) {
    if(action.prefer_tab_url == "only") {
      return [tab_urls_titles[0].tabUrl];
    } else if(action.prefer_tab_url == "both") {
      return [url, tab_urls_titles[0].tabUrl];
    }
  }
  return [url];
}

export function iqdb_lookup(u, lookup3d, action, items, tags_page_data, prefix, disable_send_original, tab_urls_titles, continue_callback) {
    var url_xhr = new FetchXMLHttpRequest();
    var baseUrl = 'https://iqdb.org/';
    var serviceName = 'IQDB';
    var failId = 'iqdbfail';
    var succId = 'iqdbsucc';
    if (lookup3d) {
        baseUrl = 'https://3d.iqdb.org/';
        serviceName = 'IQDB (3D)';
        failId = 'iqdb3fail';
        succId = 'iqdb3succ';
    }
    let appName = action.hasOwnProperty("api") && action.api === "hydownloader" ? "hydownloader": "Hydrus";
    url_xhr.open("GET", baseUrl + format_params({
        url: u
    }), true);
    url_xhr.onload = (e) => {
        withOffscreenDocument(() => {
            chrome.runtime.sendMessage({
                'what': 'parseIQDB',
                'responseText': url_xhr.responseText,
                'extprefix': extension_prefix,
                'IQDBSimilarity': items.IQDBSimilarity
            }, (response) => {
                let urls = response.urls;
                if (items.IQDBRegexFilters.length > 0) {
                    var url_list_filtered = [];

                    for (var i = 0; i < items.IQDBRegexFilters.length; i++) {
                        for (var j = 0; j < urls.length; j++) {
                            if (RegExp(items.IQDBRegexFilters[i]).test(urls[j])) url_list_filtered.push(urls[j]);
                        }
                        if (url_list_filtered.length > 0) break;
                    }

                    urls = url_list_filtered;
                }

                urls = remove_arr_dupes(urls);

                if (urls.length == 0) {
                    if ((!items.IQDBSendOriginalAlways && !items.IQDBSendOriginalNoResult) || disable_send_original) {
                        notify_error(action, failId, serviceName + ' lookup failed!', 'No good match found or couldn\'t parse ' + serviceName + ' response.', prefix);
                    } else {
                        const original_urls = get_final_original_urls(action, u, tab_urls_titles);
                        for(let uu of original_urls) {
                          download_url(uu, tags_page_data, action, prefix);
                        }
                        notify_error(action, failId, serviceName + ' lookup failed!', 'No good match found or couldn\'t parse ' + serviceName + ` response. The original URL was sent to ${appName}.`, prefix);
                    }
                    continue_callback(false);
                } else {
                    if (items.IQDBSendOriginalAlways && !disable_send_original) urls.push(u);
                    for (i = 0; i < urls.length; i++) {
                        if ((urls[i].indexOf("gelbooru") !== -1 && urls[i].indexOf("md5") !== -1) || (urls[i].indexOf("danbooru") !== -1 && urls[i].indexOf("show") !== -1)) //gelbooru hack: resolve redirect so Hydrus recognizes the URL
                        {
                            resolve_redirect_and_download_url(urls[i], tags_page_data, action, items.LookupNetworkTimeout, prefix);
                        } else {
                            download_url(urls[i], tags_page_data, action, prefix);
                        }
                    }
                    notify_succ(action, succId, 'Successful IQDB lookup', serviceName + ' lookup successful: ' + urls.length.toString() + (urls.length == 1 ? ` URL was sent to ${appName}.` : ` URLs were sent to ${appName}.`), prefix);
                    continue_callback(true);
                }
            });
        });
    }
    url_xhr.onerror = (e) => {
        if ((!items.IQDBSendOriginalAlways && !items.IQDBSendOriginalNoResult) || disable_send_original) {
            notify_error(action, failId, serviceName + ' lookup failed!', 'Network error.', prefix);
        } else {
            const original_urls = get_final_original_urls(action, u, tab_urls_titles);
            for(let uu of original_urls) {
              download_url(uu, tags_page_data, action, prefix);
            }
            notify_error(action, failId, serviceName + ' lookup failed!', 'Network error.', prefix);
        }
        continue_callback(false);
    }
    url_xhr.timeout = items.LookupNetworkTimeout;
    url_xhr.ontimeout = (e) => {
        if ((!items.IQDBSendOriginalAlways && !items.IQDBSendOriginalNoResult) || disable_send_original) {
            notify_error(action, failId, serviceName + ' lookup failed!', 'Network timeout.', prefix);
        } else {
            const original_urls = get_final_original_urls(action, u, tab_urls_titles);
            for(let uu of original_urls) {
              download_url(uu, tags_page_data, action, prefix);
            }
            notify_error(action, failId, serviceName + ' lookup failed!', 'Network timeout.', prefix);
        }
        continue_callback(false);
    }
    url_xhr.send();
}

export function saucenao_lookup(u, action, items, tags_page_data, prefix, disable_send_original, tab_urls_titles, continue_callback) {
    var url_xhr = new FetchXMLHttpRequest();
    url_xhr.open("GET", 'https://saucenao.com/search.php' + format_params({
        db: '999',
        url: u
    }), true);
    let appName = action.hasOwnProperty("api") && action.api === "hydownloader" ? "hydownloader": "Hydrus";
    url_xhr.onload = (e) => {
        withOffscreenDocument(() => {
            chrome.runtime.sendMessage({
              what: "parseSauceNao",
              responseText: url_xhr.responseText,
              SauceNaoSimilarity: items.SauceNaoSimilarity,
              extprefix: extension_prefix
            }, (response) => {
                let urls = response.urls;
                if (items.SauceNaoRegexFilters.length > 0) {
                    let url_list_filtered = [];

                    for (let i = 0; i < items.SauceNaoRegexFilters.length; i++) {
                        for (let j = 0; j < urls.length; j++) {
                            if (RegExp(items.SauceNaoRegexFilters[i]).test(urls[j])) url_list_filtered.push(urls[j]);
                        }
                        if (url_list_filtered.length > 0) break;
                    }

                    urls = url_list_filtered;
                }
                urls = remove_arr_dupes(urls);

                if (urls.length == 0) {
                    if ((!items.SauceNaoSendOriginalAlways && !items.SauceNaoSendOriginalNoResult) || disable_send_original) {
                        notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'No good match found or couldn\'t parse SauceNao response.', prefix);
                    } else {
                        const original_urls = get_final_original_urls(action, u, tab_urls_titles);
                        for(let uu of original_urls) {
                          download_url(uu, tags_page_data, action, prefix);
                        }
                        notify_error(action, "saucenaofail", 'SauceNao lookup failed!', `No good match found or couldn\'t parse SauceNao response. The original URL was sent to ${appName}.`, prefix);
                    }
                    continue_callback(false);
                } else {
                    if (items.SauceNaoSendOriginalAlways && !disable_send_original) urls.push(u);
                    for (var i = 0; i < urls.length; i++) {
                        if ((urls[i].indexOf("gelbooru") !== -1 && urls[i].indexOf("md5") !== -1) || (urls[i].indexOf("danbooru") !== -1 && urls[i].indexOf("show") !== -1)) //gelbooru hack: resolve redirect so Hydrus recognizes the URL
                        {
                            resolve_redirect_and_download_url(urls[i], tags_page_data, action, items.LookupNetworkTimeout, prefix);
                        } else {
                            download_url(urls[i], tags_page_data, action, prefix);
                        }
                    }
                    notify_succ(action, "saucenaosucc", 'Successful SauceNao lookup', 'SauceNao lookup successful: ' + urls.length.toString() + (urls.length == 1 ? ` URL was sent to ${appName}.` : ` URLs were sent to ${appName}.`), prefix);
                    continue_callback(true);
                }
            });
        });
    }
    url_xhr.onerror = (e) => {
        if ((!items.SauceNaoSendOriginalAlways && !items.SauceNaoSendOriginalNoResult) || disable_send_original) {
            notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'Network error.', prefix);
        } else {
            const original_urls = get_final_original_urls(action, u, tab_urls_titles);
            for(let uu of original_urls) {
              download_url(uu, tags_page_data, action, prefix);
            }
            notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'Network error.', prefix);
        }
        continue_callback(false);
    }
    url_xhr.timeout = items.LookupNetworkTimeout;
    url_xhr.ontimeout = (e) => {
        if ((!items.SauceNaoSendOriginalAlways && !items.SauceNaoSendOriginalNoResult) || disable_send_original) {
            notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'Network timeout.', prefix);
        } else {
            const original_urls = get_final_original_urls(action, u, tab_urls_titles);
            for(let uu of original_urls) {
              download_url(uu, tags_page_data, action, prefix);
            }
            notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'Network timeout.', prefix);
        }
        continue_callback(false);
    }
    url_xhr.send();
}

// Pending Twibooru (Philomena) / kheina reverse searches: once the opened tab finishes
// loading, the content script is asked to fill in and submit the search form.
// Pending lookups are kept in memory for speed and mirrored to chrome.storage.session so
// they survive the MV3 service worker being suspended while the tab loads.
const PENDING_TAB_SEARCH_PREFIX = 'pendingTabSearch_';

const pending_tab_searches = {};

export function queue_tab_search(tabid, what, url) {
    if (tabid === undefined || tabid === null) return;
    const entry = { what: what, url: url };
    pending_tab_searches[tabid] = entry;
    chrome.storage.session.set({ [PENDING_TAB_SEARCH_PREFIX + tabid]: entry }).catch(function(error) {
        console.log(error);
    });
}

export function take_pending_tab_search(tabid) {
    const key = PENDING_TAB_SEARCH_PREFIX + tabid;
    const in_memory = pending_tab_searches[tabid];
    delete pending_tab_searches[tabid];
    return chrome.storage.session.get(key).then(function(stored) {
        if (stored[key]) {
            chrome.storage.session.remove(key).catch(function(error) {
                console.log(error);
            });
        }
        return in_memory || stored[key];
    }).catch(function(error) {
        console.log(error);
        return in_memory;
    });
}

export function start_philomena_search(tabid, url) {
    queue_tab_search(tabid, "doPhilomenaSearch", url);
}

export function start_kheina_search(tabid, url) {
    queue_tab_search(tabid, "doKheinaSearch", url);
}

// Registered synchronously at top level so it is active whenever the service worker wakes up.
export function onPendingSearchTabUpdated(tabId, changeInfo, tab) {
    if (changeInfo.status !== 'complete') return;
    take_pending_tab_search(tabId).then(function(entry) {
        if (!entry) return;
        chrome.tabs.sendMessage(tabId, {
            what: entry.what,
            url: entry.url
        }, function() {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
        });
    });
}

// Drop pending lookups for tabs closed before they finished loading.
export function onPendingSearchTabRemoved(tabId) {
    delete pending_tab_searches[tabId];
    chrome.storage.session.remove(PENDING_TAB_SEARCH_PREFIX + tabId).catch(function() {});
}

export const lookup_site_to_url_map = {
    iqdb: "https://iqdb.org/?url=%TARGET_URL%",
    iqdb3d: "https://3d.iqdb.org/?url=%TARGET_URL%",
    saucenao: "https://saucenao.com/search.php?db=999&url=%TARGET_URL%",
    tineye: "https://tineye.com/search/?url=%TARGET_URL%",
    // Google retired searchbyimage in favor of Google Lens; the "google" site name now opens Lens
    google: "https://lens.google.com/uploadbyurl?url=%TARGET_URL%",
    yandex: "https://yandex.com/images/search?source=collections&&url=%TARGET_URL%&rpt=imageview",
    yandexeu: "https://yandex.eu/images/search?source=collections&&url=%TARGET_URL%&rpt=imageview",
    tracedotmoe: "https://trace.moe/?url=%TARGET_URL%",
    ascii2d: "https://ascii2d.net/search/url/%TARGET_URL%",
    derpi: "https://derpibooru.org/search/reverse?url=%TARGET_URL%",
    fuzzysearch: "https://fuzzysearch.net/#url=%TARGET_URL%",
    furbooru: "https://furbooru.org/search/reverse?url=%TARGET_URL%",
    ponybooru: "https://ponybooru.org/search/reverse?url=%TARGET_URL%"
}

// Upgrade outdated reverse image search URL templates from older (custom) menu configs:
// plain-HTTP IQDB/SauceNAO/TinEye/Google links become HTTPS, and the retired Google
// "searchbyimage" endpoint becomes Google Lens.
export function modernize_lookup_url_template(url_template) {
    if (typeof url_template !== 'string') return url_template;
    const legacyGoogle = /^https?:\/\/(?:www\.)?google\.[a-z.]+\/searchbyimage\?(?:.*&)?image_url=%TARGET_URL%(?:&.*)?$/i;
    if (legacyGoogle.test(url_template)) return lookup_site_to_url_map.google;
    return url_template.replace(/^http:\/\/((?:[a-z0-9-]+\.)*(?:iqdb\.org|saucenao\.com|tineye\.com|google\.[a-z.]+))(?=[\/?#:]|$)/i, 'https://$1');
}

export function simple_lookup_single_url_with_delay(url_template, url, target, delay)
{
    if(delay == 0) {
        simple_lookup_single_url(url_template, url, target);
    } else {
        setTimeout(function() {
            simple_lookup_single_url(url_template, url, target);
        }, delay);
    }
}

// Pure helper (unit tested): the page a simple lookup opens for one URL.
// Twibooru and kheina open their search page; the content script then submits the form.
export function build_lookup_url(url_template, url) {
    if(url_template == "twibooru") return "https://twibooru.org/search/reverse";
    if(url_template == "kheina") return "https://kheina.com";
    return replaceAll(url_template, '%TARGET_URL%', encodeURIComponent(url));
}

export function simple_lookup_single_url(url_template, url, target) {
    var final_url = build_lookup_url(url_template, url);

    chrome.tabs.query({
        currentWindow: true,
        active: true
    }, function(tabs) {
      /*
      The position the tab should take in the window. The provided value is clamped to between zero and the number of tabs in the window.
      */
        if (target == "current_tab") {
            chrome.tabs.update(tabs[0].id, {
                url: final_url
            }, function(tab) {
                if(url_template == "twibooru") start_philomena_search(tab.id, url);
                if(url_template == "kheina") start_kheina_search(tab.id, url);
            });
        } else {
            let newTabCfg = {
                url: final_url,
                active: target != "background_tab" && target != "nearby_background_tab",
                openerTabId: tabs[0].id
            };
            if(target === "nearby_new_tab" || target === "nearby_background_tab") {
              newTabCfg["index"] = tabs[0].index + 1;
            }
            chrome.tabs.create(newTabCfg, function(tab) {
                if(url_template == "twibooru") start_philomena_search(tab.id, url);
                if(url_template == "kheina") start_kheina_search(tab.id, url);
            });
        }
    });
}

export function simple_lookup_action(action, urls) {
    if (urls.length == 0) {
        notify_error(action, 'simple_lookup_fail', 'Simple lookup: no links found', "There were no links found in the selection!");
        return;
    }
    var target = 'background_tab';
    if (action.hasOwnProperty('target')) target = action.target;
    if (urls.length > 1 || action.sites.length > 1 || (action.sites.includes("custom") && action.urls.length > 1)) target = 'background_tab';
    var delay = 0;
    if (action.hasOwnProperty('delay')) delay = Number(action['delay']) * 1000;
    for (var k = 0; k < urls.length; k++) {
        for (var i = 0; i < action.sites.length; i++) {
            if (action.sites[i] == "twibooru") {
                simple_lookup_single_url_with_delay("twibooru", urls[k], target, k*delay);
            }
            else if (action.sites[i] == "kheina") {
                simple_lookup_single_url_with_delay("kheina", urls[k], target, k*delay);
            }
            else if (action.sites[i] != "custom") {
                simple_lookup_single_url_with_delay(lookup_site_to_url_map[action.sites[i]], urls[k], target, k*delay);
            } else {
                for (var j = 0; j < action['urls'].length; j++) {
                    simple_lookup_single_url_with_delay(modernize_lookup_url_template(action['urls'][j]), urls[k], target, k*delay);
                }
            }
        }
    }
}

export function create_reverse_lookup_config(action, iqdb3d, callback) {
    hc_storage_get({
        IQDBSendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
        IQDBSendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
        IQDBSimilarity: DEFAULT_IQDB_SIMILARITY,
        IQDB3SendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
        IQDB3SendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
        IQDB3Similarity: DEFAULT_IQDB3_SIMILARITY,
        SauceNaoSendOriginalAlways: DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS,
        SauceNaoSendOriginalNoResult: DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT,
        SauceNaoSimilarity: DEFAULT_SAUCENAO_SIMILARITY,
        LookupNetworkTimeout: DEFAULT_LOOKUP_NETWORK_TIMEOUT
    }, function(items) {
        var lookup_config = {
            IQDBSendOriginalAlways: iqdb3d ? items.IQDB3SendOriginalAlways : items.IQDBSendOriginalAlways,
            IQDBSendOriginalNoResult: iqdb3d ? items.IQDB3SendOriginalNoResult : items.IQDBSendOriginalNoResult,
            IQDBSimilarity: iqdb3d ? items.IQDB3Similarity : items.IQDBSimilarity,
            IQDBRegexFilters: [],
            SauceNaoRegexFilters: [],
            SauceNaoSendOriginalAlways: items.SauceNaoSendOriginalAlways,
            SauceNaoSendOriginalNoResult: items.SauceNaoSendOriginalNoResult,
            SauceNaoSimilarity: items.SauceNaoSimilarity,
            NetworkTimeout: items.NetworkTimeout
        };
        if (action.hasOwnProperty('similarity')) {
            lookup_config.IQDBSimilarity = action.similarity;
            lookup_config.SauceNaoSimilarity = action.similarity;
        }
        if (action.hasOwnProperty('regex_filters')) {
            lookup_config.IQDBRegexFilters = action.regex_filters;
            lookup_config.SauceNaoRegexFilters = action.regex_filters;
        }
        if (action.hasOwnProperty('send_original')) {
            lookup_config.IQDBSendOriginalAlways = action.send_original == 'always';
            lookup_config.IQDBSendOriginalNoResult = action.send_original != 'never';
            lookup_config.SauceNaoSendOriginalAlways = action.send_original == 'always';
            lookup_config.SauceNaoSendOriginalNoResult = action.send_original != 'never';
        }
        if (action.hasOwnProperty('iqdb_similarity')) {
            lookup_config.IQDBSimilarity = action.iqdb_similarity;
        }
        if (action.hasOwnProperty('saucenao_similarity')) {
            lookup_config.SauceNaoSimilarity = action.saucenao_similarity;
        }
        if (action.hasOwnProperty('iqdb_regex_filters')) {
            lookup_config.IQDBRegexFilters = action.iqdb_regex_filters;
        }
        if (action.hasOwnProperty('saucenao_regex_filters')) {
            lookup_config.SauceNaoRegexFilters = action.saucenao_regex_filters;
        }
        callback(lookup_config);
    });
}

export function exec_lookup_action_with_url_timeouts(action, urls, tab_urls_titles, callback) {
    if (urls.length == 0) {
        notify_error(action, 'no_urls_to_look_up', 'No URLs to look up', 'There were no URLs found to look up!');
        return;
    }
    create_reverse_lookup_config(action, action['action'] == 'iqdb3d', function(lookup_config) {
        get_tag_page_data_as_needed(action, function(tag_page_data) {
            if (tag_page_data === null) return null;
            if (urls.length == 1) {
                callback(action, tag_page_data, lookup_config, urls[0], tab_urls_titles);
            } else {
                customConfirm('Are you sure you want to look up the following ' + urls.length.toString() + ' URLs?\n' + urls.join('\n'), function(result) {
                    if (result) {
                        var delay = 8000;
                        if (action.hasOwnProperty('delay')) delay = Number(action['delay']) * 1000;
                        for (var i = 0; i < urls.length; i++) {
                            var wrapper = function(action, tag_page_data, lookup_config, url) {
                                setTimeout(function() {
                                    callback(action, tag_page_data, lookup_config, url, tab_urls_titles);
                                }, delay * i);
                            }
                            wrapper(action, tag_page_data, lookup_config, urls[i]);
                        }
                    }
                });
            }
        });
    });
}

export function iqdb_action(action, tag_page_data, lookup_config, url, tab_urls_titles) {
    iqdb_lookup(url, false, action, lookup_config, tag_page_data, '', false, tab_urls_titles, function(res) {});
}

export function iqdb3d_action(action, tag_page_data, lookup_config, url, tab_urls_titles) {
    iqdb_lookup(url, true, action, lookup_config, tag_page_data, '', false, tab_urls_titles, function(res) {});
}

export function saucenao_action(action, tag_page_data, lookup_config, url, tab_urls_titles) {
    saucenao_lookup(url, action, lookup_config, tag_page_data, '', false, tab_urls_titles, function(res) {});
}

export function iqdb_saucenao_action(action, tag_page_data, lookup_config, url, tab_urls_titles) {
    if (action['lookup_mode'] == 'iqdb_saucenao') {
        iqdb_lookup(url, false, action, lookup_config, tag_page_data, 'iqdb_', true, tab_urls_titles, function(res) {
            if (!res) saucenao_lookup(url, action, lookup_config, tag_page_data, 'saucenao_', false, tab_urls_titles, function(res) {});
        });
    } else {
        saucenao_lookup(url, action, lookup_config, tag_page_data, 'saucenao_', true, tab_urls_titles, function(res) {
            if (!res || action['lookup_mode'] == 'both') iqdb_lookup(url, false, action, lookup_config, tag_page_data, 'iqdb_', false, tab_urls_titles, function(res) {});
        });
    }
}
