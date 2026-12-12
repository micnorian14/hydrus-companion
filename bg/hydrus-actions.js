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

// Sending URLs, tabs and tags to Hydrus / hydownloader (and regular browser downloads), including rewrite_url, tags_from_url and preemptive cookie handling.
// Part of the MV3 service worker (native ES module, no build step).

import {
    DEFAULT_ALLOW_INLINE_TAGS,
    DEFAULT_ALWAYS_ADD_TAGS,
    DEFAULT_AUTO_MATCH_PAGE_BY_DOMAIN,
    DEFAULT_DEFAULT_PAGE,
    DEFAULT_GALLERY_WARNING,
    DEFAULT_MY_TAGS,
    DEFAULT_TAG_INPUT_SEPARATOR,
    FetchXMLHttpRequest,
    apiErrorDetails,
    fileStatusLookup,
    hc_storage_get,
    urlInfoLookup,
    withCurrentClientCredentials,
} from './common.js';
import { customAlert, customConfirm, notify_error, notify_succ } from './notify.js';
import { try_sub_template } from './util.js';
import { keyForService, mapNamesToServiceKeys } from './hydrus-api.js';
import { download_or_send_cookies } from './cookies.js';
import { resolveDestinationPageName } from './page-routing.js';

export function resolve_redirect_and_download_url(url_to_dl, tag_page_data, action, timeout, prefix = '') {
    var req = new FetchXMLHttpRequest();
    req.onload = (e) => download_url(req.responseURL, tag_page_data, action, prefix);
    req.timeout = timeout;
    req.ontimeout = (e) => notify_error(action, "resolve_redirect_timeout", "Failed to resolve redirect", "Network timeout. URL was: "+url_to_dl, prefix);
    req.onerror = (e) => notify_error(action, "resolve_redirect_error", "Failed to resolve redirect", "Network error. URL was: "+url_to_dl, prefix);
    req.open('GET', url_to_dl, true);
    req.send();
}

export function associate_url_with_hashes(credentials, url, hashes, action) {
    var url_xhr = new FetchXMLHttpRequest();
    url_xhr.open("POST", credentials.APIURL + '/add_urls/associate_url', true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", credentials.APIKey);
    url_xhr.setRequestHeader("Content-Type", "application/json");
    url_xhr.onload = (e) => {
                if (url_xhr.status == 500) {
                    notify_error(action, 'urlassocerror', 'Error while associating URL', 'Internal server error (500), URL was: ' + url + apiErrorDetails(url_xhr), '');
                } else if (url_xhr.status == 401) {
                    notify_error(action, 'urlassocerror', 'Error while associating URL', 'Missing or insufficient access (401), URL was: ' + url + apiErrorDetails(url_xhr), '');
                } else if (url_xhr.status == 403) {
                    notify_error(action, 'urlassocerror', 'Error while associating URL', 'Missing or insufficient access (403), URL was: ' + url + apiErrorDetails(url_xhr), '');
                } else if (url_xhr.status != 200) {
                    notify_error(action, 'urlassocerror', 'Error while associating URL', `Unknown error (status: ${url_xhr.status}), URL was: ${url}${apiErrorDetails(url_xhr)}`, '');
                } else if (url_xhr.status == 200) {
                    notify_succ(action, 'urlassoc', 'URL associated to hashes', `Associated URL ${url} to ${hashes.length} hash`+(hashes.length != 1 ? 'es' : ''), '');
                }
        }
    url_xhr.timeout = credentials.NetworkTimeout;
    url_xhr.ontimeout = (e) => {
        notify_error(action, 'urlassocerror', 'Error while associating URL', 'Network timeout, URL was: ' + url, '');
    }
    url_xhr.onerror = (e) => {
        notify_error(action, 'urlassocerror', 'Error while associating URL', 'Network error (maybe Hydrus is not running?), URL was: ' + url, '');
    }
    var req_data = {
            url_to_add: url,
            hashes: hashes
    };
    url_xhr.send(JSON.stringify(req_data));
}

export function download_url(url_to_dl, tag_page_data, action, prefix = '', tab_url_title = {}, highlight_src_on_page) {
    withCurrentClientCredentials((items) => {
        let api = "hydrus";
        if(action.hasOwnProperty("api") && action.api === "hydownloader") api = "hydownloader";
        let targetAppName = api === "hydownloader" ? "hydownloader" : "Hydrus";
        if(action.hasOwnProperty('rewrite_url')) {
            tab_url_title.url = url_to_dl;
            if (!tab_url_title.hasOwnProperty("tabUrl")) tab_url_title.tabUrl = '';
            if (!tab_url_title.hasOwnProperty("tabTitle")) tab_url_title.tabTitle = '';
            let res = try_sub_template(action.rewrite_url, tab_url_title);
            let error_policy = "continue";
            if(action.rewrite_url.length > 4) error_policy = action.rewrite_url[4];
            if (!res.fail || (res.fail && error_policy == "continue")) {
                url_to_dl = res.result;
            } else {
                if(error_policy == "continue_original") {

                } else if(error_policy == "fail_silent") {
                    return;
                } else if(error_policy == "fail_notify") {
                    notify_error({}, 'fail_rewrite_url', 'Error: failure in rewrite_url', `The URL was NOT sent to ${targetAppName}. The URL was: `+url_to_dl+'. The failed rule:\n'+JSON.stringify(action.rewrite_url), '');
                    return;
                }
            }
        }

        if(action.hasOwnProperty('associate_with_hashes') && api === "hydrus") {
            associate_url_with_hashes(items, url_to_dl, action.associate_with_hashes, action);
            return;
        }
        if(action.hasOwnProperty('send_cookies') && action.send_cookies) {
            var cookie_params = {
                    'keep_session_cookies': !(action.hasOwnProperty('keep_session_cookies') && !action.keep_session_cookies),
                    'ignore_cookie_blacklist': action.hasOwnProperty('ignore_cookie_blacklist') && action.ignore_cookie_blacklist,
                    'ignore_cookie_whitelist': action.hasOwnProperty('ignore_cookie_whitelist') && action.ignore_cookie_whitelist,
                    'api': api
            };
            download_or_send_cookies('preemptive', cookie_params, {}, [url_to_dl], (succ) => {
                if(!succ) {
                    notify_error(action, 'preemptive_cookie_fail', `Failed to preemptively send cookies to ${targetAppName}`, `Failed to preemptively send cookies to ${targetAppName} before sending the URL: ${url_to_dl}. The URL will be sent regardless.`, '');
                }
                download_url_internal(items, url_to_dl, tag_page_data, action, prefix, tab_url_title, highlight_src_on_page);
            });
        } else {
            download_url_internal(items, url_to_dl, tag_page_data, action, prefix, tab_url_title, highlight_src_on_page);
        }
    }, action);
}

export function download_url_internal(credentials, url_to_dl, tag_page_data, action, prefix, tab_url_title, highlight_src_on_page) {
    let api = "hydrus";
    if(action.hasOwnProperty("api") && action.api === "hydownloader") api = "hydownloader";
    const update_only = api === "hydrus" && action.hasOwnProperty('update_existing_files_with_tags') && action.update_existing_files_with_tags == 'only';
    hc_storage_get({
        AutoMatchPageByDomain: DEFAULT_AUTO_MATCH_PAGE_BY_DOMAIN
    }, function(opts) {
        // %DOMAIN% expansion and optional auto-matching of open Hydrus pages by domain.
        // Never fails the download: on any problem it falls back to the default page.
        resolveDestinationPageName(url_to_dl, action, tag_page_data, credentials, {
            api: api,
            autoMatch: !!opts.AutoMatchPageByDomain && !update_only
        }).then(destination_page_name => {
            // tag_page_data is shared by every URL of a multi-URL send: copy it.
            const resolved_tag_page_data = Object.assign({}, tag_page_data);
            delete resolved_tag_page_data.destination_page_name;
            if (destination_page_name !== null) resolved_tag_page_data.destination_page_name = destination_page_name;
            send_url_internal(credentials, url_to_dl, resolved_tag_page_data, action, prefix, tab_url_title, highlight_src_on_page);
        });
    });
}

export function send_url_internal(credentials, url_to_dl, tag_page_data, action, prefix, tab_url_title, highlight_src_on_page) {
        let api = "hydrus";
        if(action.hasOwnProperty("api") && action.api === "hydownloader") api = "hydownloader";
        let targetAppName = api === "hydrus" ? "Hydrus" : "hydownloader";
        hc_storage_get({
            GalleryWarning: DEFAULT_GALLERY_WARNING
        }, function(opts) {
            if (api === "hydrus" && opts.GalleryWarning && url_to_dl.indexOf("pixiv.net") == -1) {
                urlInfoLookup(api, url_to_dl, credentials.APIURL, credentials.APIKey, credentials.NetworkTimeout, true, function(resp) {
                    switch (resp['url_type']) {
                        case 3:
                            customAlert("The URL you are sending to Hydrus (" + url_to_dl + ") is recognized by Hydrus as a gallery URL. Due to a limitation in the Hydrus API, it is possible that instead of the entire gallery, only one page will be downloaded. To get the entire gallery, open a gallery downloader page in Hydrus and add your query there manually. You can turn this warning off in the extension options.");
                            break;
                    }
                }, function(status) {});
            }
        });
        var url_xhr = new FetchXMLHttpRequest();
        if(api === "hydrus")
        {
            url_xhr.open("POST", credentials.APIURL + '/add_urls/add_url', true);
            url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", credentials.APIKey);
        } else if(api === "hydownloader")
        {
            url_xhr.open("POST", credentials.HyDownloaderURL + '/add_or_update_urls', true);
            url_xhr.setRequestHeader("HyDownloader-Access-Key", credentials.HyDownloaderAccessKey);
        }
        url_xhr.setRequestHeader("Content-Type", "application/json");
        url_xhr.onload = (e) => {
                if (url_xhr.status == 500) {
                    notify_error(action, 'urlerror', 'Error while adding URL', 'Internal server error (500), URL was: ' + url_to_dl + apiErrorDetails(url_xhr), prefix);
                } else if (url_xhr.status == 401) {
                    notify_error(action, 'urlerror', 'Error while adding URL', 'Missing or insufficient access (401), URL was: ' + url_to_dl + apiErrorDetails(url_xhr), prefix);
                } else if (url_xhr.status == 403) {
                    notify_error(action, 'urlerror', 'Error while adding URL', 'Missing or insufficient access (403), URL was: ' + url_to_dl + apiErrorDetails(url_xhr), prefix);
                } else if (url_xhr.status != 200) {
                    notify_error(action, 'urlerror', 'Error while adding URL', `Unknown error (status: ${url_xhr.status}), URL was: ${url_to_dl}${apiErrorDetails(url_xhr)}`, prefix);
                } else if (url_xhr.status == 200) {
                    if(highlight_src_on_page) {
                        highlight_url_on_page(url_to_dl);
                    }
                }
        }
        url_xhr.timeout = credentials.NetworkTimeout;
        url_xhr.ontimeout = (e) => {
            notify_error(action, 'urlerror', 'Error while adding URL', 'Network timeout, URL was: ' + url_to_dl, prefix);
        }
        url_xhr.onerror = (e) => {
            notify_error(action, 'urlerror', 'Error while adding URL', `Network error (maybe ${targetAppName} is not running?), URL was: ` + url_to_dl, prefix);
        }
        var req_data = {
            url: url_to_dl
        };
        if (tag_page_data.hasOwnProperty('destination_page_name')) {
            req_data.destination_page_name = tag_page_data.destination_page_name;
        }
        if (tag_page_data.hasOwnProperty('service_names_to_tags')) {
            req_data.service_keys_to_additional_tags = mapNamesToServiceKeys(JSON.parse(JSON.stringify(tag_page_data.service_names_to_tags)), credentials.ServiceKeyMappings);
        }

        let fail_because_of_non_matching_tags_from_url = false;
        if (action.hasOwnProperty('tags_from_url')) {
            tab_url_title.url = url_to_dl;
            if (!tab_url_title.hasOwnProperty("tabUrl")) tab_url_title.tabUrl = '';
            if (!tab_url_title.hasOwnProperty("tabTitle")) tab_url_title.tabTitle = '';
            for (var tag_service in action.tags_from_url) {
                var items = action.tags_from_url[tag_service];
                for (var i = 0; i < items.length; i++) {
                    let res = try_sub_template(items[i], tab_url_title);
                    let error_policy = "skip_silent";
                    if(items[i].length > 4) error_policy = items[i][4];
                    if (!res.fail) {
                        const serviceKey = keyForService(tag_service, credentials.ServiceKeyMappings);
                        if (req_data.service_keys_to_additional_tags.hasOwnProperty(serviceKey)) {
                            req_data.service_keys_to_additional_tags[serviceKey].push(res.result);
                        } else {
                            req_data.service_keys_to_additional_tags[serviceKey] = [res.result];
                        }
                    } else {
                        if(error_policy == "skip_silent") {

                        } else if(error_policy == "skip_notify") {
                            notify_error({}, 'skip_tags_from_url_match', 'Failure in tags_from_url', `The URL will still be sent to ${targetAppName}. The URL was: `+url_to_dl+'. The failed rule:\n'+JSON.stringify(items[i]), '');
                        } else if(error_policy == "fail_silent") {
                            fail_because_of_non_matching_tags_from_url = true;
                        } else if(error_policy == "fail_notify") {
                            fail_because_of_non_matching_tags_from_url = true;
                            notify_error({}, 'fail_tags_from_url_match', 'Error: failure in tags_from_url', `The URL was NOT sent to ${targetAppName}. The URL was: `+url_to_dl+'. The failed rule:\n'+JSON.stringify(items[i]), '');
                        }
                    }
                }
            }
        }
        if(fail_because_of_non_matching_tags_from_url) return;

        if (tag_page_data.hasOwnProperty('show_destination_page')) {
            req_data.show_destination_page = tag_page_data.show_destination_page;
        }
        if (tag_page_data.hasOwnProperty('add_siblings_and_parents')) {
            req_data.add_siblings_and_parents = tag_page_data.add_siblings_and_parents;
        }

        //Send the request to download the URL, except if we are only updating existing files with tags.
        if(api !== "hydrus" || !(action.hasOwnProperty('update_existing_files_with_tags') && action.update_existing_files_with_tags == 'only')) {
            if(api === "hydrus")
            {
                url_xhr.send(JSON.stringify(req_data));
            } else if(api === "hydownloader")
            {
                let hydlReqData = [{
                    'url': url_to_dl,
                    'additional_data': JSON.stringify(req_data)
                }];
                if(action.hasOwnProperty('hydownloader_properties')) {
                  for(const key in action['hydownloader_properties']) {
                    hydlReqData[0][key] = action['hydownloader_properties'][key];
                  }
                }
                url_xhr.send(JSON.stringify(hydlReqData));
            }
        }

        if(api === "hydrus" && (!action.hasOwnProperty('update_existing_files_with_tags') || action.update_existing_files_with_tags != 'no')) {
            fileStatusLookup(api, url_to_dl, credentials.APIURL, credentials.APIKey, credentials.NetworkTimeout, true,
                            url_file_statuses => {
                                for(var i = 0; i < url_file_statuses.length; i++) {
                                    if(url_file_statuses[i].status == 2) {
                                        if(req_data.hasOwnProperty('service_keys_to_additional_tags')) {
                                            add_tags_to_hash(action, credentials, req_data.service_keys_to_additional_tags, url_file_statuses[i].hash, prefix, url_to_dl);
                                        }
                                    }
                                }
                            },
                            (status, errorMessage) => {
                                if(status != 200) {
                                    notify_error(action, 'urlerror_existing', 'Error while adding URL', `Error while looking up existing files for URL: ${url_to_dl}. HTTP status code: ${status}.${errorMessage ? ' Details: ' + errorMessage : ''}`, prefix);
                                }
                            }
            );
        }
}

export function add_tags_to_hash(action, credentials, service_keys_to_additional_tags, hash, prefix = '', url_to_dl = '') {
    var url_xhr = new FetchXMLHttpRequest();
    url_xhr.open("POST", credentials.APIURL + '/add_tags/add_tags', true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", credentials.APIKey);
    url_xhr.setRequestHeader("Content-Type", "application/json");

    let req_data = {
        hash: hash,
        service_keys_to_additional_tags: service_keys_to_additional_tags
    };

    url_xhr.onload = (e) => {
        if (url_xhr.status != 200) {
            notify_error(action, 'add_tags_to_hash', 'Error while adding tags to an existing file', `Error while adding tags to a file already in the Hydrus DB (with URL: ${url_to_dl}). HTTP status code: ${url_xhr.status}.${apiErrorDetails(url_xhr)}`, prefix);
        }
    }
    url_xhr.onerror = (e) => {
        notify_error(action, 'add_tags_to_hash', 'Error while adding tags to an existing file', `Error while adding tags to a file already in the Hydrus DB (with URL: ${url_to_dl}). Network error.`, prefix);
    }
    url_xhr.timeout = credentials.NetworkTimeout;
    url_xhr.ontimeout = (e) => {
        notify_error(action, 'add_tags_to_hash', 'Error while adding tags to an existing file', `Error while adding tags to a file already in the Hydrus DB (with URL: ${url_to_dl}). Network timeout.`, prefix);
    }

    url_xhr.send(JSON.stringify(req_data));
}

export function download_tabs_filter_action(a, tabs, filterText, action_data) {
    var filter = new RegExp(filterText);
    var filtered_tabs = [];
    var filtered_texts = [];
    let appName = a.hasOwnProperty("api") && a.api === "hydownloader" ? "hydownloader": "Hydrus";
    for (var i = 0; i < tabs.length; i++) {
        if (a['filter_mode'].endsWith('_url')) {
            if (filter.test(tabs[i].url)) {
                filtered_tabs.push(tabs[i]);
                filtered_texts.push(tabs[i].url);
            }
        } else {
            if (filter.test(tabs[i].title)) {
                filtered_tabs.push(tabs[i]);
                filtered_texts.push(tabs[i].title);
            }
        }
    }
    if (filtered_tabs.length == 0) {
        customAlert('No tabs matched the filter!');
    } else {
        if (a['filter_mode'].startsWith('ask_')) {
            var result = customConfirm(`Do you want to proceed with sending the matched tabs to ${appName}?\nThe following ` + filtered_tabs.length.toString() + ' items matched the filter:\n' + filtered_texts.join('\n'),
                function(result) {
                    if (result) download_tabs_action(a, filtered_tabs, action_data);
                });
        } else {
            download_tabs_action(a, filtered_tabs, action_data);
        }
    }
}

export function download_tabs_action(a, tabs, action_data) {
    if (tabs.length == 0) {
        customAlert('There are no tabs to download!');
        return;
    }
    let appName = a.hasOwnProperty("api") && a.api === "hydownloader" ? "hydownloader": "Hydrus";
    var middleClick = action_data.hasOwnProperty('middleClick') && action_data['middleClick'];
    get_tag_page_data_as_needed(a, function(tag_page_data) {
        if (tag_page_data === null) return null;
        var close_tabs = (a.hasOwnProperty('close_tabs') && (a['close_tabs'] == 'always' || (a['close_tabs'] == 'auto' && middleClick))) || (!a.hasOwnProperty('close_tabs') && middleClick);
        var urls = [];
        var titles = [];
        for (var i = 0; i < tabs.length; i++) {
            urls.push(tabs[i].url);
            titles.push(tabs[i].title);
        }
        var delay = 0;
        if (a.hasOwnProperty('delay')) delay = Number(a['delay']) * 1000;
        for (var j = 0; j < urls.length; j++) {
            if (delay > 0 && j > 0) {
                function outer(k, url, tag_page_data, a, title) {
                    setTimeout(function() {
                        download_url(url, tag_page_data, a, '', {
                            tabTitle: title,
                            tabUrl: url
                        });
                    }, delay * k);
                }
                outer(j, urls[j], tag_page_data, a, titles[j]);
            } else {
                download_url(urls[j], tag_page_data, a, '', {
                    tabTitle: titles[j],
                    tabUrl: urls[j]
                });
            }
            if (close_tabs) chrome.tabs.remove(tabs[j].id, function() {});
        }
        if (tabs.length == 1) {
            notify_succ(a, "tabsdownloaded", `Tabs sent to ${appName}`, `1 tab was sent to ${appName}!`, '');
        } else {
            if (delay == 0) {
                notify_succ(a, "tabsdownloaded", `Tabs sent to ${appName}`, tabs.length.toString() + ` tabs were sent to ${appName}!`, '');
            } else {
                notify_succ(a, "tabsdownloaded", `Tabs being sent to ${appName} (with delay)`, tabs.length.toString() + ` tabs are being sent to ${appName} (with delay)!`, '');
            }
        }
    });
}

export function get_tag_page_data_as_needed(a, callback) {
    hc_storage_get({
        TagInputSeparator: DEFAULT_TAG_INPUT_SEPARATOR,
        AlwaysAddTags: DEFAULT_ALWAYS_ADD_TAGS,
        DefaultPage: DEFAULT_DEFAULT_PAGE,
        AllowInlineTags: DEFAULT_ALLOW_INLINE_TAGS,
        MyTagList: DEFAULT_MY_TAGS
    }, function(opts) {
        if (!opts.AllowInlineTags) a.inline_tags = [];
        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError);
        }
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, function(tabs) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError);
            }
            chrome.tabs.sendMessage(tabs[0].id, {
                what: "getTagPageData",
                TagInputSeparator: opts.TagInputSeparator,
                AlwaysAddTags: opts.AlwaysAddTags,
                DefaultPage: opts.DefaultPage,
                MyTagList: opts.MyTagList,
                action: a
            }, function(response) {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
                if (!response) return; // no content script on this page (e.g. vivaldi:// pages)
                callback(response.res);
            });
        });
    });
}

export function highlight_url_on_page(url) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError);
        }
        chrome.tabs.sendMessage(tabs[0].id, {
            what: "highlightURL",
            url: url
        });
    });
}

export function send_to_hydrus_action(action, urls, tab_urls_and_titles, highlight_src_on_page) {
    highlight_src_on_page = highlight_src_on_page || false;
    let appName = action.hasOwnProperty("api") && action.api === "hydownloader" ? "hydownloader": "Hydrus";
    if (urls.length == 0) {
        notify_error(action, 'no_urls_to_send', 'No URLs to send', `There were no URLs found to send to ${appName}!`);
        return;
    }
    get_tag_page_data_as_needed(action, function(tag_page_data) {
        if (tag_page_data === null) return null;
        if (urls.length == 1) {
            download_url(urls[0], tag_page_data, action, '', tab_urls_and_titles.length == 0 ? {} : tab_urls_and_titles[0], highlight_src_on_page);
            if(!action.hasOwnProperty('associate_with_hashes')) notify_succ(action, 'url_sent', `URL sent to ${appName}`, urls[0]);
        } else {
            customConfirm('Are you sure you want to send the following ' + urls.length.toString() + ` URLs to ${appName}?\n` + urls.join('\n'), function(result) {
                if (result) {
                    var delay = 0;
                    if (action.hasOwnProperty('delay')) delay = Number(action['delay']) * 1000;
                    for (var j = 0; j < urls.length; j++) {
                        if (delay > 0 && j > 0) {
                            function outer(k, url, tag_page_data, action, tab_url_and_title) {
                                setTimeout(function() {
                                    download_url(url, tag_page_data, action, '', tab_url_and_title, highlight_src_on_page);
                                }, delay * k);
                            }
                            outer(j, urls[j], tag_page_data, action, tab_urls_and_titles.length < j + 1 ? {} : tab_urls_and_titles[j]);
                        } else {
                            download_url(urls[j], tag_page_data, action, '', tab_urls_and_titles.length < j + 1 ? {} : tab_urls_and_titles[j], highlight_src_on_page);
                        }
                    }
                    if (delay == 0) {
                        notify_succ(action, 'urls_sent', `URLs sent to ${appName}`, urls.length.toString() + ` URLs were sent to ${appName}.`);
                    } else {
                        notify_succ(action, 'urls_sent', `URLs being sent to ${appName} (with delay)`, urls.length.toString() + ` URLs are being sent to ${appName} (with delay).`);
                    }
                }
            });
        }
    });
}

export function regular_download_action(action, urls, tab_urls_and_titles) {
    if (urls.length == 0) {
        notify_error(action, 'no_urls_to_download', 'No URLs to download', `There were no URLs found to download!`);
        return;
    }
    for (var j = 0; j < urls.length; j++) {
        download_url_regular(urls[j], action, tab_urls_and_titles.length < j + 1 ? {} : tab_urls_and_titles[j]);
    }
}

export function download_url_regular(url_to_dl, action, tab_url_title = {}) {
    const targetAppName = "the browser's downloads";
    if(action.hasOwnProperty('rewrite_url')) {
        tab_url_title.url = url_to_dl;
        if (!tab_url_title.hasOwnProperty("tabUrl")) tab_url_title.tabUrl = '';
        if (!tab_url_title.hasOwnProperty("tabTitle")) tab_url_title.tabTitle = '';
        let res = try_sub_template(action.rewrite_url, tab_url_title);
        let error_policy = "continue";
        if(action.rewrite_url.length > 4) error_policy = action.rewrite_url[4];
        if (!res.fail || (res.fail && error_policy == "continue")) {
            url_to_dl = res.result;
        } else {
            if(error_policy == "continue_original") {

            } else if(error_policy == "fail_silent") {
                return;
            } else if(error_policy == "fail_notify") {
                notify_error({}, 'fail_rewrite_url', 'Error: failure in rewrite_url', `The URL was NOT sent to ${targetAppName}. The URL was: `+url_to_dl+'. The failed rule:\n'+JSON.stringify(action.rewrite_url), '');
                return;
            }
        }
    }
    chrome.downloads.download({'url': url_to_dl, 'saveAs': action.hasOwnProperty('save_as') && action.save_as});
}
