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

// chrome.runtime.onMessage handler for the popup, options page, utilities page and content scripts.
// Part of the MV3 service worker (native ES module, no build step).

import {
    DEFAULT_SUB_ASK_FOR_ABORT_AFTER,
    DEFAULT_SUB_ASK_FOR_ADDITIONAL_TAGS,
    DEFAULT_SUB_ASK_FOR_CHECK_INTERVAL,
    DEFAULT_SUB_ASK_FOR_START_PAUSED,
    DEFAULT_SUB_DEFAULT_ABORT_AFTER,
    DEFAULT_SUB_DEFAULT_ADDITIONAL_TAGS,
    DEFAULT_SUB_DEFAULT_CHECK_INTERVAL,
    DEFAULT_SUB_DEFAULT_START_PAUSED,
    FetchXMLHttpRequest,
    apiErrorDetails,
    fileStatusLookup,
    hc_storage_get,
    recreate_menus,
    urlInfoLookup,
    withCurrentClientCredentials,
} from './common.js';
import { customConfirm, customPrompt, notify_error, notify_succ } from './notify.js';
import { open_links_with_delay } from './util.js';
import {
    addTagToService,
    add_subscription,
    fileMetadataLookup,
    removeTagFromService,
} from './hydrus-api.js';
import { execute_user_action } from './menus.js';

export function onRuntimeMessage(request, sender, sendResponse) {
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError.message);
    }
    if (request.what == "recreateMenus") {
        recreate_menus();
        return;
    }
    if (request.what == "popupButtonClicked") {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, function(tabs) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError);
            }
            execute_user_action(request.id, {
                source: 'popupButton',
                'middleClick': request.middleClick,
                tabUrl: tabs.length > 0 && tabs[0].hasOwnProperty('url') ? tabs[0].url : '',
                tabTitle: tabs.length > 0 && tabs[0].hasOwnProperty('title') ? tabs[0].title : ''
            });
        });
    } else if (request.what == "inlineLinkDownload") {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, function(tabs) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError);
            }
            execute_user_action(request.id, {
                source: 'inline_link',
                linkUrl: request.url,
                inline_tags: request.tags,
                tabUrl: tabs.length > 0 && tabs[0].hasOwnProperty('url') ? tabs[0].url : '',
                tabTitle: tabs.length > 0 && tabs[0].hasOwnProperty('title') ? tabs[0].title : ''
            });
        });
    } else if (request.what == "inlineLinkDownloadMultiple") {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, function(tabs) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError);
            }
            execute_user_action(request.id, {
                source: 'inline_link_multiple',
                urls: request.urls,
                inline_tags: request.tags,
                tabUrl: tabs.length > 0 && tabs[0].hasOwnProperty('url') ? tabs[0].url : '',
                tabTitle: tabs.length > 0 && tabs[0].hasOwnProperty('title') ? tabs[0].title : ''
            });
        });
    } else if (request.what == "openURLsWithDelay") {
        open_links_with_delay(request.urls, request.delay);
    } else if (request.what == "needClientUpdate") {
        withCurrentClientCredentials(function(items) {
            chrome.runtime.sendMessage({
                'what': 'updateClient',
                'clientID': items.CurrentClient
            }, function() {
                void chrome.runtime.lastError;
            });
        });
    } else if (request.what == "needInstanceUpdate") {
        withCurrentClientCredentials(function(items) {
            chrome.runtime.sendMessage({
                'what': 'updateInstance',
                'clientID': items.HyDCurrentClient
            }, function() {
                void chrome.runtime.lastError;
            });
        });
    } else if (request.what == "fileStatusLookup") {
        fileStatusLookup(request.api, request.url, request.apiurl, request.apikey, request.timeout, request.no_replacements, function(response) {
            sendResponse(response);
        }, function() {});
        return true;
    } else if (request.what == "urlInfoLookup") {
        urlInfoLookup(request.api, request.url, request.apiurl, request.apikey, request.timeout, request.no_replacements, function(response) {
            sendResponse(response);
        }, function(status) {});
        return true;
    } else if (request.what == "fileMetadataLookup") {
        fileMetadataLookup(request.hash, request.apiurl, request.apikey, request.timeout, function(response) {
            sendResponse(response);
        }, function(status) {});
        return true;
    } else if (request.what == "addTagToService") {
        addTagToService(request.hash, request.tag, request.tag_service, request.is_remote_service, request.apiurl, request.apikey, request.timeout, request.serviceKeyMappings, function(response) {
            sendResponse(response);
        });
        return true;
    } else if (request.what == "removeTagFromService") {
        removeTagFromService(request.hash, request.tag, request.tag_service, request.is_remote_service, request.apiurl, request.apikey, request.timeout, request.serviceKeyMappings, function(response) {
            sendResponse(response);
        });
        return true;
    } else if(request.what == "deleteSubscriptions") {
        let subsData = JSON.parse(request.subsData);
        let ids = [];
        for(let i = 0; i < subsData["existing_subscriptions"].length; ++i)
        {
            ids.push(subsData["existing_subscriptions"][i].id);
        }
        withCurrentClientCredentials(function(items) {
            let xhr = new FetchXMLHttpRequest();
            xhr.open("POST", items.HyDownloaderURL + '/delete_subscriptions', true);
            xhr.setRequestHeader("HyDownloader-Access-Key", items.HyDownloaderAccessKey);
            xhr.setRequestHeader("Content-Type", "application/json");
            xhr.timeout = items.NetworkTimeout;
            xhr.onload = (e) => {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
                chrome.runtime.sendMessage({'what': 'updateTabInfo'}, () => void chrome.runtime.lastError);
                if(xhr.status == 200)
                {
                    notify_succ({}, 'delsubs_succ', 'Subscriptions deleted', 'Subscriptions deleted!', '');
                } else {
                    notify_error({}, 'fail_del_sub', 'Failed to delete subscription', `Error: failed to delete subscription (HTTP status: ${xhr.status}).${apiErrorDetails(xhr)}`, '');
                }
            }
            xhr.onerror = (e) => {
                notify_error({}, 'fail_del_sub', 'Failed to delete subscription', `Error: failed to delete subscription (network error).${apiErrorDetails(xhr)}`, '');
            }
            xhr.ontimeout = (e) => {
                notify_error({}, 'fail_del_sub', 'Failed to delete subscription', `Error: failed to delete subscription (network timeout)`, '');
            }
            xhr.send(JSON.stringify({'ids': ids}));
        });
        sendResponse({});
        return true;
    } else if(request.what == "addSubscription") {
        let subsData = JSON.parse(request.subsData);
        hc_storage_get({
            SubAskForStartPaused: DEFAULT_SUB_ASK_FOR_START_PAUSED,
            SubAskForCheckInterval: DEFAULT_SUB_ASK_FOR_CHECK_INTERVAL,
            SubAskForAdditionalTags: DEFAULT_SUB_ASK_FOR_ADDITIONAL_TAGS,
            SubAskForAbortAfter: DEFAULT_SUB_ASK_FOR_ABORT_AFTER,
            SubDefaultStartPaused: DEFAULT_SUB_DEFAULT_START_PAUSED,
            SubDefaultCheckInterval: DEFAULT_SUB_DEFAULT_CHECK_INTERVAL,
            SubDefaultAdditionalTags: DEFAULT_SUB_DEFAULT_ADDITIONAL_TAGS,
            SubDefaultAbortAfter: DEFAULT_SUB_DEFAULT_ABORT_AFTER
        }, function(cfg) {
         let skipPromptFn = defVal => ((a, b, c) => c(defVal));
         let skipPromptFn2 = defVal => ((a, b) => b(defVal));
         let ivalFn = cfg.SubAskForCheckInterval ? customPrompt : skipPromptFn(cfg.SubDefaultCheckInterval);
         let additionalTagsFn = cfg.SubAskForAdditionalTags ? customPrompt : skipPromptFn(cfg.SubDefaultAdditionalTags);
         let abortAfterFn = cfg.SubAskForAbortAfter ? customPrompt : skipPromptFn(cfg.SubDefaultAbortAfter);
         let startPausedFn = cfg.SubAskForStartPaused ? customConfirm : skipPromptFn2(cfg.SubDefaultStartPaused);
         ivalFn('Check interval in hours:', cfg.SubDefaultCheckInterval, function(interval_result) {
            let interval = Number(interval_result) * 3600;
            if(interval !== interval || interval < 0.1) return; //nan
            additionalTagsFn('Additional tags:', cfg.SubDefaultAdditionalTags, function(additional_tags_result) {
              abortAfterFn('Stop after this many already seen files:', cfg.SubDefaultAbortAfter, function(abort_after_result) {
                let abort_after = Number(abort_after_result);
                if(abort_after !== abort_after || abort_after < 1) return;
                startPausedFn('Start paused?', function(start_paused_result) {
                  add_subscription(subsData["sub_downloader"], subsData["sub_keywords"], {}, interval, start_paused_result, additional_tags_result, abort_after)
                });
              });
            });
         });
        });
        sendResponse({});
        return true;
    }
}
