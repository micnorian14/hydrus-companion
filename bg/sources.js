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

// Collecting the URLs an action works on: selections, links on the page, tab sets; plus open/copy links and closing tabs already known to Hydrus.
// Part of the MV3 service worker (native ES module, no build step).

import {
    extension_prefix,
    extractDatabaseStatus,
    fileStatusLookup,
    getActualContexts,
    withCurrentClientCredentials,
} from './common.js';
import { customConfirm, customPrompt, notify_error, notify_succ } from './notify.js';
import { open_links_with_delay, remove_arr_dupes, repeat_item } from './util.js';
import { copyToClipboard, withOffscreenDocument } from './offscreen.js';

export function get_selection_links_internal(image_mode, callback, filter) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError);
        }
        chrome.tabs.sendMessage(tabs[0].id, {
            what: "getSelection"
        }, function(response) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
            if (!response) return; // no content script on this page
            var url = response.url;
            var pathname = new URL(url).pathname;
            url = url.substring(0, url.lastIndexOf(pathname));
            if (!url.endsWith("/")) url = url + "/";

            withOffscreenDocument(()=>{
                chrome.runtime.sendMessage({
                    what: "parseLinks",
                    extprefix: extension_prefix,
                    subject: response.subject,
                    body: response.body,
                    image_mode: image_mode,
                    runtimeid: chrome.runtime.id,
                    url: url
                }, (response) => {
                    let urls = response.urls;
                    urls = remove_arr_dupes(urls);

                    if(filter !== undefined) {
                        var filtered_urls = [];
                        var re = RegExp(filter);
                        for(var i = 0; i < urls.length; i++) {
                            if(re.test(urls[i])) filtered_urls.push(urls[i]);
                        }
                        urls = filtered_urls;
                    }

                    callback(urls);
                });
            });
        })
    })
}

export function get_selection_links(action, image_mode, callback) {
    if(action.hasOwnProperty('ask_selection_url_filter') && action['ask_selection_url_filter']) {
        customPrompt('URL filter regex:', '', function(result) {
            get_selection_links_internal(image_mode, callback, result);
        });
    } else if(action.hasOwnProperty('selection_url_filter')) {
        get_selection_links_internal(image_mode, callback, action['selection_url_filter']);
    } else get_selection_links_internal(image_mode, callback);
}

export function open_links_action(a) {
    var delay = 0;
    if (a.hasOwnProperty('delay')) delay = a['delay'] * 1000;
    get_selection_links(a, false, function(urls) {
        if (urls.length == 0) {
            notify_error(a, 'open_links_fail', 'Open links: no links found', "There were no links found in the selection!");
        } else {
            customConfirm('Are you sure you want to open the following ' + urls.length.toString() + ' URLs in separate tabs?\n' + urls.join('\n'), function(result) {
                if (result) {
                    open_links_with_delay(urls, delay);
                }
            });
        }
    });
}

export function copy_links_action(a) {
    get_selection_links(a, false, function(urls) {
        if (urls.length == 0) {
            notify_error(a, 'copy_links_fail', 'Copy links: no links found', "There were no links found in the selection!");
        } else {
            copyToClipboard(urls.join("\n"));
            if(urls.length != 1) {
                notify_succ(a, "copy_links_succ", "Links copied to clipboard", `${urls.length} links were copied to the clipboard!`, '');
            } else {
                notify_succ(a, "copy_links_succ", "Links copied to clipboard", `1 link was copied to the clipboard!`, '');
            }
        }
    });
}

export function get_tabs(tab_set, action, action_data, callback)
{
    if(tab_set == 'all')
    {
        chrome.tabs.query({
            currentWindow: !(action.hasOwnProperty('all_windows') && action.all_windows == true)
        }, callback);
    } else if(tab_set == 'current')
    {
        if (action_data.hasOwnProperty('tabId')) {
            chrome.tabs.get(action_data.tabId, function(tab) {
                callback([tab])
            });
        } else {
            chrome.tabs.query({
                currentWindow: true,
                active: true
            }, callback);
        }
    } else if(tab_set == 'selected')
    {
        chrome.tabs.query({
            currentWindow: !(action.hasOwnProperty('all_windows') && action.all_windows == true),
            highlighted: true
        }, callback);
    } else if(tab_set == 'left')
    {
         chrome.tabs.query({
            currentWindow: true
        }, function(tabs) {
            var filtered_tabs = [];
            var activeIndex = -1;
            if (action_data.hasOwnProperty('tabId')) {
                for (var i = 0; i < tabs.length; i++) {
                    if (tabs[i].id == action_data.tabId) {
                        activeIndex = tabs[i].index;
                        break;
                    }
                }
            } else {
                for (i = 0; i < tabs.length; i++) {
                    if (tabs[i].active) {
                        activeIndex = tabs[i].index;
                        break;
                    }
                }
            }
            for (i = 0; i < tabs.length; i++) {
                if (tabs[i].index < activeIndex) {
                    filtered_tabs.push(tabs[i]);
                }
            }
            callback(filtered_tabs);
        });
    } else if(tab_set == 'right')
    {
        chrome.tabs.query({
            currentWindow: true
        }, function(tabs) {
            var filtered_tabs = [];
            var activeIndex = -1;
            if (action_data.hasOwnProperty('tabId')) {
                for (var i = 0; i < tabs.length; i++) {
                    if (tabs[i].id == action_data.tabId) {
                        activeIndex = tabs[i].index;
                        break;
                    }
                }
            } else {
                for (i = 0; i < tabs.length; i++) {
                    if (tabs[i].active) {
                        activeIndex = tabs[i].index;
                        break;
                    }
                }
            }
            for (i = 0; i < tabs.length; i++) {
                if (tabs[i].index > activeIndex) {
                    filtered_tabs.push(tabs[i]);
                }
            }
            callback(filtered_tabs);
        });
    } else
    {
        callback([]);
    }
}

export function get_urls_from_current_page(action, source_data, callback) {
    chrome.tabs.query({
      active: true,
      currentWindow: true
    }, function(tabs) {
        let tab_url_and_title = {
          'tabUrl': tabs[0].url,
          'tabTitle': tabs[0].title
        };

        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError);
        }

        chrome.tabs.sendMessage(tabs[0].id, {
            what: "urlsFromPageSource",
            regex: action.hasOwnProperty("regex") ? action.regex : ".*"
        }, function(response) {
          if (chrome.runtime.lastError) {
              console.log(chrome.runtime.lastError.message);
          }
          if (!response) return; // no content script on this page
          callback(response.urls, tab_url_and_title);
        });
    });
}

export function get_urls_from_data(action, source_data, callback) {
    var res = [];
    var noCallbackAtEnd = false;
    var highlight_src_on_page = false;

    var tab_url_and_title = {};
    if (source_data.hasOwnProperty('tabUrl')) {
        tab_url_and_title['tabUrl'] = source_data.tabUrl;
    }
    if (source_data.hasOwnProperty('tabTitle')) {
        tab_url_and_title['tabTitle'] = source_data.tabTitle;
    }

    if (action.hasOwnProperty('use_tab_urls') && ["simple_lookup", "iqdb", "saucenao", "iqdb_saucenao", "iqdb3d"].indexOf(action.action) != -1)
    {
        get_tabs(action.use_tab_urls, action, source_data, function(tabs) {
            let urls = [];
            for (let i = 0; i < tabs.length; i++) {
                urls.push(tabs[i].url);
            }
            callback(urls);
        });
        return;
    }

    const actualContexts = getActualContexts(action);
    for (var i = 0; i < actualContexts.length; i++) {
        if (actualContexts[i] == 'inline_link_multiple') {
            if (source_data.hasOwnProperty('urls')) {
                noCallbackAtEnd = true;
                var urls_titles = repeat_item(tab_url_and_title, source_data.urls.length);
                callback(source_data.urls, urls_titles);
            }
            break;
        } else if (actualContexts[i] == 'selection') {
            noCallbackAtEnd = true;
            highlight_src_on_page = true;
            //first arg: if we're sending to hydrus we prefer links in the selection, while for reverse lookup we prefer images
            get_selection_links(action, action['action'] != 'send_to_hydrus', function(links) {
                var urls_titles = repeat_item(tab_url_and_title, links.length);
                callback(links, urls_titles, highlight_src_on_page);
            });
            break;
        } else if (['image', 'audio', 'video'].includes(actualContexts[i])) {
            highlight_src_on_page = true;
            if ((action['action'] === 'send_to_hydrus' || action['action'] === 'regular_download') && (!action.hasOwnProperty('force_media_src') || !action.force_media_src)) {
                if (source_data.hasOwnProperty('linkUrl')) {
                    res.push(source_data.linkUrl);
                    break;
                } else if (source_data.hasOwnProperty('srcUrl')) {
                    res.push(source_data.srcUrl);
                    break;
                }
            } else {
                if (source_data.hasOwnProperty('srcUrl')) {
                    res.push(source_data.srcUrl);
                    break;
                } else if (source_data.hasOwnProperty('linkUrl')) {
                    res.push(source_data.linkUrl);
                    break;
                }
            }
        } else if (actualContexts[i] == 'link' || actualContexts[i] == 'inline_link' || actualContexts[i] == 'inline_icon') {
            if (source_data.hasOwnProperty('linkUrl')) {
                res.push(source_data.linkUrl);
                break;
            }
        } else if (actualContexts[i] == 'page') {
            if (source_data.hasOwnProperty('pageUrl')) {
                res.push(source_data.pageUrl);
                break;
            } else if (source_data.hasOwnProperty('tabUrl')) {
                res.push(source_data.tabUrl);
                break;
            }
        } else if (actualContexts[i] == 'hoverlink') {
            chrome.tabs.query({
                active: true,
                currentWindow: true
            }, function(tabs) {
                highlight_src_on_page = true;

                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError);
                }

                if (tabs[0].hasOwnProperty("url")) tab_url_and_title.tabUrl = tabs[0].url;
                if (tabs[0].hasOwnProperty("title")) tab_url_and_title.tabTitle = tabs[0].title;

                chrome.tabs.sendMessage(tabs[0].id, {
                    what: "getHoveredLink"
                }, function(response) {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                    if (response !== undefined && response.hoveredLink && response.hoveredLink != '') {
                        callback([response.hoveredLink], [tab_url_and_title], highlight_src_on_page);
                    } else {
                        callback([], [], highlight_src_on_page);
                    }
                });
            });
            noCallbackAtEnd = true;
            break;
        } else if (actualContexts[i] == 'hoverimage') {
            chrome.tabs.query({
                active: true,
                currentWindow: true
            }, function(tabs) {
                highlight_src_on_page = true;

                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError);
                }

                if (tabs[0].hasOwnProperty("url")) tab_url_and_title.tabUrl = tabs[0].url;
                if (tabs[0].hasOwnProperty("title")) tab_url_and_title.tabTitle = tabs[0].title;

                chrome.tabs.sendMessage(tabs[0].id, {
                    what: "getHoveredImage"
                }, function(response) {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                    if (response !== undefined && response.hoveredImage && response.hoveredImage != '') {
                        callback([response.hoveredImage], [tab_url_and_title], highlight_src_on_page);
                    } else {
                        callback([], [], highlight_src_on_page);
                    }
                });
            });
            noCallbackAtEnd = true;
            break;
        }
    }

    if (!noCallbackAtEnd) {
        urls_titles = repeat_item(tab_url_and_title, res.length);
        callback(res, urls_titles, highlight_src_on_page);
    }
}

export function close_known_tabs_action(menuData, tabs, action_data) {
    withCurrentClientCredentials(function(items) {
        let api = "hydrus";
        let aURL = items.APIURL;
        let aKey = items.APIKey;
        if(menuData.hasOwnProperty("api") && menuData.api == "hydownloader")
        {
            api = "hydownloader";
            aURL = items.HyDownloaderURL;
            aKey = items.HyDownloaderAccessKey;
        }
        for(let i = 0; i < tabs.length; ++i) {
            if(tabs[i].hasOwnProperty('url')) {
                let wrapper = function(tabUrl, tabId) {
                fileStatusLookup(api, tabUrl, aURL, aKey, items.NetworkTimeout, false, function(response) {
                    let dbStatus = extractDatabaseStatus(api, response);
                    let inDB = dbStatus[0];
                    let deleted = dbStatus[1];
                    let anchorFound = dbStatus[2];
                    let inHyDownloaderDB = dbStatus[3];
                    let subscribed = dbStatus[4];
                    if(inDB || deleted || anchorFound || inHyDownloaderDB || subscribed) chrome.tabs.remove(tabId, function() {});
                }, function(status) {})
                };
                wrapper(tabs[i].url, tabs[i].id)
            }
        }
    }, menuData);
}
