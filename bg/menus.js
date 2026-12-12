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

// Action dispatcher: runs a configured menu action, and maps context menu clicks and keyboard shortcuts onto it.
// Part of the MV3 service worker (native ES module, no build step).

import {
    arr_intersection,
    getMultiItemConfig,
    hc_storage_get,
    hc_storage_set,
    isMenuDisabled,
    urlInfoLookup,
    withCurrentClientCredentials,
} from './common.js';
import { customPrompt, notify_error, notify_succ } from './notify.js';
import {
    add_subscription,
    setCurrentClient,
    setCurrentInstance,
    set_user_agent,
    switch_lookup_api,
} from './hydrus-api.js';
import { check_autosend_cookies, download_or_send_cookies } from './cookies.js';
import {
    download_tabs_action,
    download_tabs_filter_action,
    regular_download_action,
    send_to_hydrus_action,
} from './hydrus-actions.js';
import {
    close_known_tabs_action,
    copy_links_action,
    get_tabs,
    get_urls_from_current_page,
    get_urls_from_data,
    open_links_action,
} from './sources.js';
import {
    exec_lookup_action_with_url_timeouts,
    iqdb3d_action,
    iqdb_action,
    iqdb_saucenao_action,
    saucenao_action,
    simple_lookup_action,
} from './reverse-search.js';

export function onClickHandler(info, tab) {
    var data = {
        'source': 'contextMenu'
    };
    if (info.hasOwnProperty('srcUrl')) data.srcUrl = info.srcUrl;
    if (info.hasOwnProperty('linkUrl')) data.linkUrl = info.linkUrl;
    if (info.hasOwnProperty('pageUrl')) data.pageUrl = info.pageUrl;
    if (tab && tab.hasOwnProperty('url')) data.tabUrl = tab.url;
    if (tab && tab.hasOwnProperty('id')) data.tabId = tab.id;
    if (tab && tab.hasOwnProperty('title')) data.tabTitle = tab.title;
    execute_user_action(info.menuItemId, data);
}

export function onCommand(cmd) {
    if (cmd.startsWith("action-")) {
        var num = parseInt(cmd.substr(7));
        getMultiItemConfig(function(MenuConfigRaw) {
            chrome.tabs.query({
                active: true,
                currentWindow: true
            }, function(tabs) {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError);
                }
                var menuConfig = JSON.parse(MenuConfigRaw);
                for (var i = 0; i < menuConfig.length; i++) {
                    if (!isMenuDisabled(menuConfig[i]) && menuConfig[i].hasOwnProperty('shortcuts')) {
                        if (menuConfig[i]['shortcuts'].includes(num)) {
                            execute_user_action(menuConfig[i]["id"], {
                                "source": "shortcut",
                                tabUrl: tabs.length > 0 && tabs[0].hasOwnProperty('url') ? tabs[0].url : '',
                                tabTitle: tabs.length > 0 && tabs[0].hasOwnProperty('title') ? tabs[0].title : ''
                            });
                        }
                    }
                }
            });
        });
    }
}

export function execute_user_action(action_id, action_data) {
    getMultiItemConfig(function(MenuConfigRaw) {
        var menuConfig = JSON.parse(MenuConfigRaw);
        for (var i = 0; i < menuConfig.length; i++) {
            if (isMenuDisabled(menuConfig[i])) continue;
            var a = menuConfig[i];
            if (action_data.hasOwnProperty('inline_tags')) a.inline_tags = action_data.inline_tags; //Hack to pass tags coming from content scripts
            if (a['id'] == action_id) {
                if (a['action'] == 'open_links') {
                    open_links_action(a);
                } else if(a['action'] == 'copy_links') {
                    copy_links_action(a);
                } else if(a['action'] == 'trigger_shortcut') {
                    for (var ii = 0; ii < menuConfig.length; ii++) {
                        if(!menuConfig[ii].hasOwnProperty('shortcuts')) continue;
                        if(arr_intersection(menuConfig[ii]['shortcuts'],a['target_shortcuts']).length > 0) {
                            execute_user_action(menuConfig[ii]['id'], action_data);
                        }
                    }
                } else if (a['action'] == 'send_to_hydrus') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles, highlight_src_on_page) {
                            send_to_hydrus_action(a_, urls, tab_urls_titles, highlight_src_on_page);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'regular_download') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles, highlight_src_on_page) {
                            regular_download_action(a_, urls, tab_urls_titles);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'send_urls_from_current_page') {
                    function wrapper(a_) {
                        get_urls_from_current_page(a_, action_data, function(urls, tab_urls_titles) {
                            send_to_hydrus_action(a_, urls, tab_urls_titles, false);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'simple_lookup') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls) {
                            simple_lookup_action(a_, urls);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'iqdb') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles) {
                            exec_lookup_action_with_url_timeouts(a_, urls, tab_urls_titles, iqdb_action);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'iqdb3d') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles) {
                            exec_lookup_action_with_url_timeouts(a_, urls, tab_urls_titles, iqdb3d_action);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'saucenao') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles) {
                            exec_lookup_action_with_url_timeouts(a_, urls, tab_urls_titles, saucenao_action);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'iqdb_saucenao') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles) {
                            exec_lookup_action_with_url_timeouts(a_, urls, tab_urls_titles, iqdb_saucenao_action);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'add_subscription') {
                    function wrapper(menuData) {
                        chrome.tabs.query({
                          active: true,
                          currentWindow: true
                        }, tabs => {
                          withCurrentClientCredentials(function(items) {
                            urlInfoLookup("hydownloader", tabs[0].url, items.HyDownloaderURL, items.HyDownloaderAccessKey, items.NetworkTimeout, false, function(resp) {
                              const hdl = resp["sub_downloader"];
                              if(hdl === "") {
                                notify_error(menuData, 'sub_not_recognized', 'Failed to add subscription!', 'hydownloader does not recognize this page as subscribable!');
                                return;
                              }
                              add_subscription(hdl, resp["sub_keywords"], menuData["properties"]);
                            }, function(status) {});
                          });
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_current_tab') {
                    function wrapper(menuData) {
                        get_tabs('current', menuData, action_data, function(tabs){
                            download_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_all_tabs') {
                    function wrapper(menuData) {
                        get_tabs('all', menuData, action_data, function(tabs) {
                            download_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_tabs_right') {
                    function wrapper(menuData) {
                        get_tabs('right', menuData, action_data, function(tabs) {
                            download_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_tabs_left') {
                    function wrapper(menuData) {
                        get_tabs('left', menuData, action_data, function(tabs) {
                            download_tabs_action(menuData, tabs, action_data)
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_selected_tabs') {
                    function wrapper(menuData) {
                        get_tabs('selected', menuData, action_data, function(tabs) {
                            download_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_tabs_url_filter') {
                    function wrapper(menuData) {
                        chrome.tabs.query({
                            currentWindow: !(a.hasOwnProperty('all_windows') && a.all_windows == true)
                        }, function(tabs) {
                            var filtered_tabs = [];
                            if (menuData['filter_mode'].startsWith('ask_')) {
                                if (menuData['filter_mode'] == 'ask_url') {
                                    customPrompt('URL filter regex:', '', function(result) {
                                        download_tabs_filter_action(menuData, tabs, result, action_data);
                                    });
                                } else if (menuData['filter_mode'] == 'ask_title') {
                                    customPrompt('Title filter regex:', '', function(result) {
                                        download_tabs_filter_action(menuData, tabs, result, action_data);
                                    });
                                }
                            } else download_tabs_filter_action(menuData, tabs, menuData['filter_regex'], action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'switch_client') {
                    if(!a.hasOwnProperty('api') || a.api === "hydrus")
                    {
                        function wrapper(menuData) {
                            setCurrentClient(menuData['client_id'], function() {
                                chrome.runtime.sendMessage({
                                    'what': 'updateClient',
                                    'clientID': menuData['client_id']
                                });
                                notify_succ({}, 'client_changed', 'Default client changed', 'Default client changed to ' + menuData['client_id']);
                            });
                        };
                        wrapper(a);
                    } else if(a.api === "hydownloader")
                    {
                        function wrapper(menuData) {
                            setCurrentInstance(menuData['client_id'], function() {
                                chrome.runtime.sendMessage({
                                    'what': 'updateInstance',
                                    'instanceID': menuData['client_id']
                                });
                                notify_succ({}, 'instance_changed', 'Default instance changed', 'Default hydownloader instance changed to ' + menuData['client_id']);
                            });
                        };
                        wrapper(a);
                    }
                } else if (a['action'] == 'close_known_tabs') {
                    function wrapper(menuData) {
                        chrome.tabs.query({
                            currentWindow: !(a.hasOwnProperty('all_windows') && a.all_windows == true)
                        }, function(tabs) {
                            close_known_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'set_user_agent') {
                    function wrapper(menuData) {
                        set_user_agent(menuData);
                    };
                    wrapper(a);
                } else if (a['action'] == 'toggle_inline_link_lookup') {
                    function wrapper(menuData) {
                        hc_storage_get({
                            InlineLookupPersistentToggle: true
                        }, function(items) {
                            let filter = {};
                            if(!menuData.hasOwnProperty('everywhere') || !menuData.everywhere) {
                                filter = {
                                    active: true,
                                    currentWindow: true
                                }
                            }
                            let msg = { what: "toggleInlineLookup" };
                            if(menuData.hasOwnProperty("state")) msg['state'] = menuData['state'];
                            if(menuData.hasOwnProperty("persistent")) {
                                if(menuData.hasOwnProperty("state")) {
                                    items.InlineLookupPersistentToggle = menuData.state;
                                } else {
                                    items.InlineLookupPersistentToggle = !items.InlineLookupPersistentToggle;
                                }
                                msg['state'] = items.InlineLookupPersistentToggle;
                            }
                            hc_storage_set({
                                InlineLookupPersistentToggle: items.InlineLookupPersistentToggle
                            }, function() {
                                chrome.tabs.query(filter, tabs => {
                                    if (chrome.runtime.lastError) {
                                        console.log(chrome.runtime.lastError);
                                    }
                                    for(var i = 0; i < tabs.length; i++) {
                                        chrome.tabs.sendMessage(tabs[i].id, msg);
                                    }
                                });
                            });
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'refresh_inline_link_lookup') {
                    function wrapper(menuData) {
                        let filter = {};
                        if(!menuData.hasOwnProperty('everywhere') || !menuData.everywhere) {
                            filter = {
                                active: true,
                                currentWindow: true
                            }
                        }
                        chrome.tabs.query(filter, tabs => {
                            if (chrome.runtime.lastError) {
                                console.log(chrome.runtime.lastError);
                            }
                            for(var i = 0; i < tabs.length; i++) {
                                chrome.tabs.sendMessage(tabs[i].id, {
                                    what: "refreshInlineLookup"
                                });
                            }
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'toggle_inline_icons') {
                    function wrapper(menuData) {
                        hc_storage_get({
                            InlineIconsPersistentToggle: true
                        }, function(items) {
                            let filter = {};
                            if(!menuData.hasOwnProperty('everywhere') || !menuData.everywhere) {
                                filter = {
                                    active: true,
                                    currentWindow: true
                                }
                            }
                            let msg = { what: "toggleInlineIcons" };
                            if(menuData.hasOwnProperty("state")) msg['state'] = menuData['state'];
                            if(menuData.hasOwnProperty("persistent")) {
                                if(menuData.hasOwnProperty("state")) {
                                    items.InlineIconsPersistentToggle = menuData.state;
                                } else {
                                    items.InlineIconsPersistentToggle = !items.InlineIconsPersistentToggle;
                                }
                                msg['state'] = items.InlineIconsPersistentToggle;
                            }
                            hc_storage_set({
                                InlineIconsPersistentToggle: items.InlineIconsPersistentToggle
                            }, function() {
                                chrome.tabs.query(filter, tabs => {
                                    if (chrome.runtime.lastError) {
                                        console.log(chrome.runtime.lastError);
                                    }
                                    for(var i = 0; i < tabs.length; i++) {
                                        chrome.tabs.sendMessage(tabs[i].id, msg);
                                    }
                                });
                            });
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'refresh_inline_icons') {
                    function wrapper(menuData) {
                        let filter = {};
                        if(!menuData.hasOwnProperty('everywhere') || !menuData.everywhere) {
                            filter = {
                                active: true,
                                currentWindow: true
                            }
                        }
                        chrome.tabs.query(filter, tabs => {
                            if (chrome.runtime.lastError) {
                                console.log(chrome.runtime.lastError);
                            }
                            for(var i = 0; i < tabs.length; i++) {
                                chrome.tabs.sendMessage(tabs[i].id, {
                                    what: "refreshInlineIcons"
                                });
                            }
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'restore_rightclick') {
                    function wrapper(menuData) {
                        let filter = {
                          active: true,
                          currentWindow: true
                        }
                        chrome.tabs.query(filter, tabs => {
                            if (chrome.runtime.lastError) {
                                console.log(chrome.runtime.lastError);
                            }
                            chrome.tabs.sendMessage(tabs[0].id, {
                                what: "restoreRightClick"
                            });
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'get_all_cookies') {
                    function wrapper(menuData) {
                        download_or_send_cookies('all', menuData, action_data);
                    };
                    wrapper(a);
                } else if (a['action'] == 'get_current_cookies') {
                    function wrapper(menuData) {
                        download_or_send_cookies('current', menuData, action_data);
                    };
                    wrapper(a);
                } else if (a['action'] == 'send_current_cookies') {
                    function wrapper(menuData) {
                        download_or_send_cookies('send', menuData, action_data);
                    };
                    wrapper(a);
                } else if (a['action'] == 'send_all_cookies') {
                    function wrapper(menuData) {
                        download_or_send_cookies('send_all', menuData, action_data);
                    };
                    wrapper(a);
                } else if (a['action'] == 'send_autocookies') {
                    check_autosend_cookies(true);
                } else if (a['action'] == 'switch_lookup_api') {
                    switch_lookup_api();
                }
            }
        }
    });
}
