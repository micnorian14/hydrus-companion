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

var last_menu_error = "";

function arr1_subset_of_arr2(arr1, arr2) {
    for (var i = 0; i < arr1.length; i++) {
        if (!arr2.includes(arr1[i])) return false;
    }
    return true;
}

function getFreeItemSpace(callback) {
    chrome.storage.sync.getBytesInUse(null, bytesInUse => callback(bytesInUse));
}

function isStringArray(obj) {
    if (Array.isArray(obj)) {
        for (var i = 0; i < obj.length; i++) {
            if (typeof obj[i] != 'string') return false;
        }
    } else return false;
    return true;
}

function setMultiItemConfig(objectToStore, callback, configName = 'MenuConfig') {
    var i = 0,
    storageObj = {},
    maxValueBytes, index, segment, counter;

    var maxBytesPerItem = chrome.storage.sync.QUOTA_BYTES_PER_ITEM - 16;

    while (objectToStore.length > 0) {
        index = configName + i++;
        if (i > 9) return false;
        maxValueBytes = maxBytesPerItem - lengthInUtf8Bytes(index);

        counter = maxValueBytes;
        segment = objectToStore.substr(0, counter);
        while (lengthInUtf8Bytes(JSON.stringify(segment)) > maxValueBytes)
            segment = objectToStore.substr(0, --counter);

        storageObj[index] = segment;
        objectToStore = objectToStore.substr(counter);
    }

        hc_storage_set({
            [`${configName}0`]: '*INVALID*',
            [`${configName}1`]: '',
            [`${configName}2`]: '',
            [`${configName}3`]: '',
            [`${configName}4`]: '',
            [`${configName}5`]: '',
            [`${configName}6`]: '',
            [`${configName}7`]: '',
            [`${configName}8`]: '',
            [`${configName}9`]: ''
        }, function() {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
                    hc_storage_set(storageObj, function() {
                        if (chrome.runtime.lastError) {
                            console.log(chrome.runtime.lastError.message);
                        }
                                    callback();
                    });
        });
        return true;
}

function menu_error(msg) {
    if (msg == "") {
        last_menu_error = "";
    } else {
        last_menu_error += msg + "<br>";
        alert(msg);
    }
}

function validate_menu_config(raw_text) {
    var validate_shortcuts = function(id, item, propname = 'shortcuts') {
        let ok = true;
        if (item.hasOwnProperty(propname)) {
            if (Array.isArray(item[propname])) {
                for (var i = 0; i < item[propname].length; i++) {
                    if (!Number.isInteger(item[propname][i]) || item[propname][i] < 1 || item[propname][i] > 32) ok = false;
                }
            } else ok = false;
            if (!ok) menu_error('Invalid shortcuts in ' + id);
        }
        return ok;
    };
    var validate_parent_id = function(id, item, ids) {
        if(item.hasOwnProperty("parent_id")) {
            if(typeof item.parent_id != 'string') {
                menu_error('parent_id property must be a string in ' + id);
                return false;
            }
            if(arr_intersection(CONTEXTMENU_CONTEXTS, getActualContexts(item)).length == 0) {
                menu_error('parent_id property can only appear in menu items that are shown in a context menu, in: ' + id);
                return false;
            }
            if(item.parent_id == id) {
                menu_error('Can\'t parent menu item to itself, in: ' + id);
                return false;
            }
            if(!ids.includes(item.parent_id)) {
                menu_error('parent_id must be a previously defined menu item ID, in: ' + id);
                return false;
            }
        }
        return true;
    }
    var validate_notify = function(id, item, prefix) {
        if (item.hasOwnProperty(prefix + 'notify')) {
            if (!['always', 'on_fail', 'never'].includes(item[prefix + 'notify'])) {
                menu_error('Invalid notification settings in ' + id);
                return false;
            }
        }
        return true;
    };
    var validate_tags_from_url = function(id, item) {
        if (item.hasOwnProperty("tags_from_url")) {
            for (var tagservice in item['tags_from_url']) {
                if (typeof tagservice === 'string') {
                    if (!Array.isArray(item['tags_from_url'][tagservice])) {
                        menu_error('Expected an array of length 4 or 5 string arrays in tags_from_url, got something else in' + id);
                        return false;
                    } else {
                        for (var l = 0; l < item['tags_from_url'][tagservice].length; l++) {
                            if (!isStringArray(item['tags_from_url'][tagservice][l]) || (item['tags_from_url'][tagservice][l].length != 4 && item['tags_from_url'][tagservice][l].length != 5)) {
                                menu_error('Expected an array of length 4 or 5 string arrays in tags_from_url, got something else in' + id);
                                return false;
                            } else {
                                if(item['tags_from_url'][tagservice][l].length == 5 && !["fail_silent", "fail_notify", "skip_silent", "skip_notify"].includes(item['tags_from_url'][tagservice][l][4])) {
                                    menu_error('Expected one of continue, skip_silent, skip_notify, fail_silent, fail_notify but got something else in' + id);
                                    return false;
                                }
                            }
                        }
                    }
                } else {
                    menu_error('Tag service names must be strings (in tags_from_url), in: ' + id);
                    return false;
                }
            }
        }
        if (item.hasOwnProperty("rewrite_url"))
        {
            if(!isStringArray(item['rewrite_url']) || (item['rewrite_url'].length != 4 && item['rewrite_url'].length != 5)) {
                menu_error('Expected a string array of length 4 or 5 in rewrite_url, got something else in' + id);
                return false;
            } else {
                if(item['rewrite_url'].length == 5 && !["continue", "continue_original", "fail_silent", "fail_notify"].includes(item['rewrite_url'][4])) {
                    menu_error('Expected one of continue, continue_original, fail_silent, fail_notify but got something else in' + id);
                    return false;
                }
            }
        }
        return true;
    };
    var validate_tags_and_pages = function(id, item) {
        if (item.hasOwnProperty("tags")) {
            for (var tagservice in item['tags']) {
                if (typeof tagservice === 'string') {
                    if (!isStringArray(item['tags'][tagservice])) {
                        menu_error('Tags must be given as arrays of strings in: ' + id);
                        return false;
                    }
                } else {
                    menu_error('Tag service names must be strings in: ' + id);
                    return false;
                }
            }
        }
        if (item.hasOwnProperty('send_cookies') && !(typeof item.send_cookies === 'boolean')) {
            menu_error('The value of the send_cookies property is invalid in ' + id);
            return false;
        }
        if (item.hasOwnProperty('update_existing_files_with_tags') && item.update_existing_files_with_tags != 'yes' && item.update_existing_files_with_tags != 'no' && item.update_existing_files_with_tags != 'only') {
            menu_error('The value of the update_existing_files_with_tags property is invalid in ' + id);
            return false;
        }
        if (item.hasOwnProperty('keep_session_cookies') && !(typeof item.keep_session_cookies === 'boolean')) {
            menu_error('The value of the keep_session_cookies property is invalid in ' + id);
            return false;
        }
        if (item.hasOwnProperty('ignore_cookie_blacklist') && !(typeof item.ignore_cookie_blacklist === 'boolean')) {
            menu_error('The value of the ignore_cookie_blacklist property is invalid in ' + id);
            return false;
        }
        if (item.hasOwnProperty('ignore_cookie_whitelist') && !(typeof item.ignore_cookie_whitelist === 'boolean')) {
            menu_error('The value of the ignore_cookie_whitelist property is invalid in ' + id);
            return false;
        }
        if (item.hasOwnProperty("ask_tags")) {
            if (!Array.isArray(item['ask_tags'])) {
                menu_error('The value of ask_tags should be an array of arrays of strings in ' + id);
                return false;
            } else {
                for (var k = 0; k < item['ask_tags'].length; k++) {
                    if (!isStringArray(item['ask_tags'][k])) {
                        menu_error('The value of ask_tags should be an array of arrays of strings in ' + id);
                        return false;
                    }
                }
            }
        }
        if (item.hasOwnProperty("ask_tags_defaults"))
        {
          if(!item.hasOwnProperty("ask_tags")) {
            menu_error('The ask_tags_defaults property can only be used together with ask_tags in ' + id);
            return false;
          }
          if (!Array.isArray(item['ask_tags_defaults'])) {
            menu_error('The value of ask_tags_defaults must be an array in ' + id);
            return false;
          }
          if(item["ask_tags"].length != item["ask_tags_defaults"].length) {
            menu_error('The ask_tags_defaults array must have the same number of elements as ask_tags in ' + id);
            return false;
          }
          if(!isStringArray(item["ask_tags_defaults"])) {
            menu_error('The value of ask_tags_defaults should be an array of strings in ' + id);
            return false;
          }
        }
        if (item.hasOwnProperty("target_page")) {
            if (["new", "name", "ask", "default", "template"].includes(item["target_page"])) {
                if ((item["target_page"] == "name" || item["target_page"] == "template") && (!item.hasOwnProperty("target_page_name") || typeof item["target_page_name"] !== 'string')) {
                    menu_error('Invalid or missing target_page_name in ' + id);
                    return false;
                }
            } else {
                menu_error('Value of target_page property is invalid in ' + id);
                return false;
            }
        }
        if (item.hasOwnProperty('show_destination_page') && !(typeof item.show_destination_page === 'boolean')) {
            menu_error('The value of the show_destination_page property is invalid in ' + id);
            return false;
        }
        if (item.hasOwnProperty('add_siblings_and_parents') && !(typeof item.add_siblings_and_parents === 'boolean')) {
            menu_error('The value of the add_siblings_and_parents property is invalid in ' + id);
            return false;
        }
        if (item.hasOwnProperty('associate_with_hashes') && !isStringArray(item.associate_with_hashes)) {
            menu_error('The value of the associate_with_hashes property is invalid in' + id);
            return false;
        }
        return true;
    };
    var validate_url_regex_filter = function(id, item) {
        if (item.hasOwnProperty('ask_selection_url_filter') && item.hasOwnProperty('selection_url_filter')) {
            menu_error('Can\'t use both ask_selection_url_filter and selection_url_filter at the same time in ' + id);
            return false;
        }
        if (item.hasOwnProperty("selection_url_filter")) {
            if (typeof item['selection_url_filter'] !== 'string') {
                menu_error('The value of selection_url_filter is invalid in ' + id);
                return false;
            }
        }
        if (item.hasOwnProperty("ask_selection_url_filter")) {
            if (typeof item['ask_selection_url_filter'] !== 'boolean') {
                menu_error('The value of ask_selection_url_filter is invalid in ' + id);
                return false;
            }
        }
        return true;
    }
    var validate_reverse_lookup_options = function(id, item, prefix) {
        if (prefix != '' && item.hasOwnProperty("regex_filters")) {
            menu_error("You can't have a regex_filters property in " + id + ", it needs to be prefixed with the site name");
            return false;
        }
        if (prefix != '' && item.hasOwnProperty("similarity")) {
            menu_error("You can't have a similarity property in " + id + ", it needs to be prefixed with the site name");
            return false;
        }
        if (prefix != '' && item.hasOwnProperty("notify")) {
            menu_error("You can't have a notify property in " + id + ", it needs to be prefixed with the site name");
            return false;
        }
        if (prefix != '' && item.hasOwnProperty(prefix + "send_original")) {
            menu_error("The send_original property can't have a prefix in: " + id);
            return false;
        }
        if (prefix != '' && !item.hasOwnProperty("send_original")) {
            menu_error("You must set the send_original property in " + id);
            return false;
        }
        if (item.hasOwnProperty(prefix + "similarity") && (!Number.isInteger(item[prefix + "similarity"]) || item[prefix + "similarity"] < 0 || item[prefix + "similarity"] > 100)) {
            menu_error("The value of the " + prefix + "similarity property is invalid in " + id);
            return false;
        }
        if (item.hasOwnProperty(prefix + "regex_filters") && !isStringArray(item[prefix + "regex_filters"])) {
            menu_error("The value of the " + prefix + "regex_filters property is invalid in " + id);
            return false;
        }
        if (item.hasOwnProperty("send_original") && !["always", "never", "on_fail"].includes(item["send_original"])) {
            menu_error("The value of the send_originals property is invalid in " + id);
            return false;
        }
        return true;
    };
    var validate_delay = function(id, item) {
        if (item.hasOwnProperty('delay')) {
            if (!Number.isInteger(item.delay) || item.delay < 0) {
                menu_error('Invalid delay in ' + id);
                return false;
            }
        }
        return true;
    }
    var validate_send_tabs = function(id, item) {
        if (!validate_notify(id, item, '')) {
            return false;
        }
        if (!validate_tags_and_pages(id, item)) {
            return false;
        }
        if (item.hasOwnProperty("close_tabs")) {
            if (!["always", "never", "auto"].includes(item['close_tabs'])) {
                menu_error('The value of the close_tabs property is invalid in ' + id);
                return false;
            }
        }
        if (item.hasOwnProperty("all_windows")  && !["send_all_tabs", "send_selected_tabs", "send_tabs_url_filter"].includes(item.action)) {
            menu_error('The all_windows property can\'t be used with this action, in ' + id);
            return false;
        }
        if (item.hasOwnProperty("all_windows")  && typeof item.all_windows != 'boolean') {
            menu_error('The value of the all_windows property is invalid in ' + id);
            return false;
        }
        if (!validate_delay(id, item)) {
            return false;
        }
        if (!validate_tags_from_url(id, item)) return false;
        return true;
    }
    var menuConfig = null;
    try {
        menuConfig = JSON.parse(raw_text);
        if (!Array.isArray(menuConfig)) {
            menu_error('Menu config must be a JSON array!');
            return false;
        }
        var ids = [];
        for (var i = 0; i < menuConfig.length; i++) {
            var item = menuConfig[i];
            if (!item.hasOwnProperty('id')) {
                menu_error('Menu item has no ID!');
                return false;
            }
            if (typeof item.id != 'string') {
                menu_error('Menu item ID must be a string!');
                return false;
            }
            var id = item['id'];
            if (ids.includes(id)) {
                menu_error('Multiple menu items with same ID: ' + id);
                return false;
            }
            ids.push(id);
            if (!item.hasOwnProperty('title')) {
                menu_error('Menu item has no title: ' + id);
                return false;
            }
            if (!item.hasOwnProperty('action')) {
                menu_error('Menu item has no action: ' + id);
                return false;
            }
            if (item.hasOwnProperty('api')) {
                if(item.api !== "hydownloader" && item.api !== "hydrus")
                {
                    menu_error('Menu item has invalid API: ' + id);
                    return false;
                }
            }
            if (item.hasOwnProperty('use_tab_urls'))
            {
                if(["iqdb", "iqdb3d", "iqdb_saucenao", "saucenao", "simple_lookup"].indexOf(item.action) == -1)
                {
                    menu_error('The use_tab_urls property can only be used with reverse lookup actions, in: ' + id);
                    return false;
                }
                if(["right", "left", "all", "selected", "current"].indexOf(item.use_tab_urls) == -1)
                {
                    menu_error('The value of the use_tab_urls property is invalid in ' + id);
                    return false;
                }
            }
            if (item.hasOwnProperty('prefer_tab_url')) {
                if(["iqdb", "iqdb3d", "iqdb_saucenao", "saucenao"].indexOf(item.action) == -1)
                {
                    menu_error('The prefer_tab_url property can only be used with reverse lookup actions, in: ' + id);
                    return false;
                }
                if(["only", "both", "no"].indexOf(item.prefer_tab_url) == -1)
                {
                    menu_error('The value of the prefer_tab_url property is invalid in ' + id);
                    return false;
                }
            }
            if (item.hasOwnProperty('enabled') && typeof item.enabled != 'boolean') {
                menu_error('The value of the enabled property is invalid in ' + id);
                return false;
            }
            if (item.hasOwnProperty('visible') && typeof item.visible != 'boolean') {
                menu_error('The value of the visible property is invalid in ' + id);
                return false;
            }
            if (!item.hasOwnProperty('contexts') || (!Array.isArray(item['contexts']) && item['contexts'] !== 'any')) {
                menu_error('Menu item has no contexts: ' + id);
                return false;
            }
            if(Array.isArray(item['contexts']))
            {
                if(!action_to_contexts.hasOwnProperty(item['action'])) {
                    menu_error('Invalid action in ' + id);
                    return false;
                }
                if (!arr1_subset_of_arr2(item['contexts'], action_to_contexts[item['action']])) {
                    menu_error('Invalid or unsupported contexts in ' + id);
                    return false;
                }
                if ([...new Set(item['contexts'])].length != item['contexts'].length) {
                    menu_error('Menu item has repeated contexts: ' + id);
                    return false;
                }
            }
            if(item.hasOwnProperty('show_icon')) {
                if(["link", "non_link", "all"].indexOf(item.show_icon) == -1)
                {
                    menu_error('The value of the show_icon property is invalid in ' + id);
                    return false;
                }
            }
            if (item.hasOwnProperty('client_id') && typeof item.client_id != 'string') {
                menu_error('Invalid client ID in ' + id);
                return false;
            }
            if (!validate_shortcuts(id, item)) return false;
            if (!validate_parent_id(id, item, ids)) return false;
            if (getActualContexts(item).indexOf("selection") != -1) {
                if(!validate_url_regex_filter(id, item)) return false;
            }
            if (item.action == 'none') {
            } else if (item.action == 'separator') {
            } else if (item.action == 'trigger_shortcut') {
                if (!validate_shortcuts(id, item, 'target_shortcuts')) return false;
            } else if (item.action == 'copy_links') {
            } else if (item.action == 'open_links') {
                if (!validate_delay(id, item)) {
                    return false;
                }
            } else if (item.action == 'send_to_hydrus' || item.action == 'send_urls_from_current_page') {
                if (item.hasOwnProperty('force_media_src') && item.action == 'send_urls_from_current_page') {
                    menu_error('The force_media_src property is not supported in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('force_media_src') && !(typeof item.force_media_src === 'boolean')) {
                    menu_error('The value of the force_media_src property is invalid in ' + id);
                    return false;
                }
                if (item.action == 'send_urls_from_current_page' && item.hasOwnProperty('regex') && !(typeof item.regex === 'string')) {
                    menu_error('The value of the regex property is invalid in ' + id);
                    return false;
                }
                if (!validate_tags_and_pages(id, item)) return false;
                if (!validate_notify(id, item, '')) return false;
                if (!validate_tags_from_url(id, item)) return false;
                if (!validate_delay(id, item)) {
                    return false;
                }
            } else if(item.action == 'regular_download') {
                if (item.hasOwnProperty('force_media_src') && !(typeof item.force_media_src === 'boolean')) {
                    menu_error('The value of the force_media_src property is invalid in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('save_as') && !(typeof item.save_as === 'boolean')) {
                    menu_error('The value of the save_as property is invalid in ' + id);
                    return false;
                }
            } else if (item.action == 'simple_lookup') {
                if (!item.hasOwnProperty('sites')
                    || !isStringArray(item['sites'])
                    || !arr1_subset_of_arr2(item['sites'], ["iqdb", "iqdb3d", "saucenao", "tineye", "google", "yandex", "yandexeu", "tracedotmoe", "custom", "ascii2d", "derpi", "fuzzysearch", "furbooru", "ponybooru", "twibooru", "kheina"])) {
                    menu_error('Missing sites property in ' + id);
                    return false;
                }
                if (item['sites'].includes('custom') && (!item.hasOwnProperty('urls') || !isStringArray(item['urls']))) {
                    menu_error('Missing urls property in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('target') && !["new_tab", "current_tab", "background_tab", "nearby_new_tab", "nearby_background_tab"].includes(item['target'])) {
                    menu_error('Invalid target property in ' + id);
                    return false;
                }
            } else if (item.action == 'iqdb') {
                if (!validate_tags_and_pages(id, item)) return false;
                if (!validate_notify(id, item, '')) return false;
                if (!validate_reverse_lookup_options(id, item, '')) return false;
            } else if (item.action == 'iqdb3d') {
                if (!validate_tags_and_pages(id, item)) return false;
                if (!validate_notify(id, item, '')) return false;
                if (!validate_reverse_lookup_options(id, item, '')) return false;
            } else if (item.action == 'saucenao') {
                if (!validate_tags_and_pages(id, item)) return false;
                if (!validate_notify(id, item, '')) return false;
                if (!validate_reverse_lookup_options(id, item, '')) return false;
            } else if (item.action == 'iqdb_saucenao') {
                if (!validate_tags_and_pages(id, item)) return false;
                if (!validate_notify(id, item, 'iqdb_')) return false;
                if (!validate_reverse_lookup_options(id, item, 'iqdb_')) return false;
                if (!validate_notify(id, item, 'saucenao_')) return false;
                if (!validate_reverse_lookup_options(id, item, 'saucenao_')) return false;
                if (!item.hasOwnProperty('lookup_mode') || !['iqdb_saucenao', 'saucenao_iqdb', 'both'].includes(item['lookup_mode'])) {
                    menu_error('Missing or invalid lookup_mode property in ' + id);
                    return false;
                }
            } else if (item.action == 'send_current_tab') {
                if (!validate_send_tabs(id, item)) return false;
            } else if (item.action == 'send_all_tabs') {
                if (!validate_send_tabs(id, item)) return false;
            } else if (item.action == 'send_tabs_right') {
                if (!validate_send_tabs(id, item)) return false;
            } else if (item.action == 'send_tabs_left') {
                if (!validate_send_tabs(id, item)) return false;
            } else if (item.action == 'send_autocookies') {
            } else if (item.action == 'send_selected_tabs') {
                if (!validate_send_tabs(id, item)) return false;
            } else if (item.action == 'send_tabs_url_filter') {
                if (!validate_send_tabs(id, item)) return false;
                if (!item.hasOwnProperty('filter_mode') || !["ask_title", "ask_url", "predefined_title", "predefined_url"].includes(item['filter_mode'])) {
                    menu_error('Missing or invalid filter_mode property in ' + id);
                    return false;
                }
                if (item['filter_mode'].startsWith('predefined_') && (!item.hasOwnProperty("filter_regex") || typeof item["filter_regex"] !== 'string')) {
                    menu_error('Missing or invalid filter_regex property in ' + id);
                    return false;
                }
            } else if (item.action == 'switch_client') {
                if (!item.hasOwnProperty('client_id') || typeof item.client_id != 'string') {
                    menu_error('Missing or invalid client ID in ' + id);
                    return false;
                }
            } else if (item.action == 'add_subscription') {
                if (!item.hasOwnProperty('properties')) {
                    menu_error('Missing or invalid properties key in ' + id);
                    return false;
                }
            } else if (item.action == 'set_user_agent') {
                if (item.hasOwnProperty('user_agent') && typeof item.user_agent != 'string') {
                    menu_error('The user agent must be a string in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('domain') && typeof item.domain != 'string') {
                    menu_error('The domain must be a string in ' + id);
                    return false;
                }
            } else if (item.action == 'close_known_tabs') {
                if (item.hasOwnProperty("all_windows")  && typeof item.all_windows != 'boolean') {
                    menu_error('The value of the all_windows property is invalid in ' + id);
                    return false;
                }
            } else if (item.action == 'toggle_inline_link_lookup' || item.action == 'refresh_inline_link_lookup' || item.action == 'toggle_inline_icons' || item.action == 'refresh_inline_icons') {
                if (item.hasOwnProperty('everywhere') && typeof item.everywhere != 'boolean') {
                    menu_error('The value of the everywhere property is invalid in ' + id);
                    return false;
                }
                if(item.action == 'toggle_inline_link_lookup' || item.action == 'toggle_inline_icons') {
                    if(item.hasOwnProperty('state') && typeof item.state != 'boolean') {
                        menu_error('The value of the state property is invalid in ' + id);
                        return false;
                    }
                    if(item.hasOwnProperty('persistent') && typeof item.persistent != 'boolean') {
                        menu_error('The value of the persistent property is invalid in ' + id);
                        return false;
                    }
                }
            } else if (item.action == 'get_all_cookies' || item.action == 'get_current_cookies') {
                if (item.hasOwnProperty('display_only') && typeof item.display_only != 'boolean') {
                    menu_error('The value of the display_only property is invalid in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('keep_session_cookies') && typeof item.keep_session_cookies != 'boolean') {
                    menu_error('The value of the keep_session_cookies property is invalid in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('ignore_cookie_blacklist') && typeof item.ignore_cookie_blacklist != 'boolean') {
                    menu_error('The value of the ignore_cookie_blacklist property is invalid in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('ignore_cookie_whitelist') && typeof item.ignore_cookie_whitelist != 'boolean') {
                    menu_error('The value of the ignore_cookie_whitelist property is invalid in ' + id);
                    return false;
                }
            } else if (item.action == 'send_current_cookies' || item.action == 'send_all_cookies') {
                if (item.hasOwnProperty('keep_session_cookies') && typeof item.keep_session_cookies != 'boolean') {
                    menu_error('The value of the keep_session_cookies property is invalid in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('ignore_cookie_blacklist') && typeof item.ignore_cookie_blacklist != 'boolean') {
                    menu_error('The value of the ignore_cookie_blacklist property is invalid in ' + id);
                    return false;
                }
                if (item.hasOwnProperty('ignore_cookie_whitelist') && typeof item.ignore_cookie_whitelist != 'boolean') {
                    menu_error('The value of the ignore_cookie_whitelist property is invalid in ' + id);
                    return false;
                }
                if (!validate_notify(id, item, '')) return false;
            } else if (item.action == 'restore_rightclick') {
            } else if (item.action == 'switch_lookup_api') {
            } else {
                menu_error('Invalid menu item type: ' + item.type);
                return false;
            }
        }
    } catch (err) {
        menu_error(err.message);
        return false;
    }
    return true;
}

function json_to_simplified_config(json) {
    var menuConfig = JSON.parse(json);
    var result = "";
    for (var i = 0; i < menuConfig.length; i++) {
        result += "[" + menuConfig[i]['id'] + "]\n";
        for (var key in menuConfig[i]) {
            if (menuConfig[i].hasOwnProperty(key) && key != "id") {
                result += key + " = " + replaceAll(JSON.stringify(menuConfig[i][key], null, 0), "\n", "") + "\n";
            }
        }
        result += "\n";
    }
    return result;
}

function simplified_config_to_json(str) {
    var lines = str.split('\n');
    var id_found = false;
    var current_id = "";
    var current_item_json_str = "";
    var result = "";
    for (var i = 0; i < lines.length; ++i) {
        var line = lines[i].trim();
        if (line.length > 0) {
            if (line.startsWith('[') && line.endsWith(']')) {
                if (id_found) {
                    current_item_json_str = '"id":"' + current_id + '",\n' + current_item_json_str;
                    if (current_item_json_str.endsWith(',\n')) {
                        current_item_json_str = current_item_json_str.substring(0, current_item_json_str.length - 2);
                    }
                    result += "{\n" + current_item_json_str + "\n},\n";
                    current_item_json_str = "";
                }
                id_found = true;
                current_id = line.substring(1, line.length - 1);
                if (current_id.length == 0) {
                    menu_error('Invalid menu configuration: item ID can\'t be empty');
                    return "INVALID";
                }
            } else if (id_found && line.indexOf("=") != -1) {
                var key = line.substring(0, line.indexOf('='))
                    .trim();
                var value = line.substring(line.indexOf('=') + 1).trim();
                if (key.length == 0) {
                    menu_error('Invalid menu configuration: key can\'t be empty');
                    return "INVALID";
                } else if (value.length == 0) {
                    menu_error('Invalid menu configuration: value can\'t be empty');
                    return "INVALID";
                }
                current_item_json_str += '"' + key + '":' + value + ',\n';
            } else {
                if (!id_found) {
                    menu_error('Invalid menu configuration: expected a [menu_item_id], got something else');
                } else {
                    menu_error('Invalid menu configuration: expected a [menu_item_id] or a key-value pair, got something else');
                }
                return "INVALID";
            }
        }
    }
    if (id_found) {
        current_item_json_str = '"id":"' + current_id + '",\n' + current_item_json_str;
        if (current_item_json_str.endsWith(',\n')) {
            current_item_json_str = current_item_json_str.substring(0, current_item_json_str.length - 2);
        }
        result += "{\n" + current_item_json_str + "\n},\n";
    }
    if (result.endsWith(',\n')) {
        result = result.substring(0, result.length - 2);
    }
    result = "[\n" + result + "\n]";
    return result;
}

function show_save_error(msg) {
    var status = document.getElementById('status');
    menu_error(msg);
    status.innerHTML = last_menu_error + 'Failed to save settings, try fixing the error(s) above then saving again!';
    menu_error("");
}

function save_options() {
    hc_storage_get({
        RawJSONMenuConfig: DEFAULT_RAW_JSON_MENU_CONFIG
    }, function(current_config) {
    chrome.storage.local.set({
      DoNotSync: document.getElementById('DoNotSync').checked
    }, function() {
        var MenuConfigRaw = document.getElementById('MenuConfig').value;
        var status = document.getElementById('status');
        if (!current_config.RawJSONMenuConfig) {
            MenuConfigRaw = simplified_config_to_json(MenuConfigRaw);
            if (MenuConfigRaw == "INVALID") {
                show_save_error('The menu configuration is invalid, your settings were not saved!');
                return;
            }
        }
        if (!validate_menu_config(MenuConfigRaw)) {
            show_save_error('The menu configuration is invalid, your settings were not saved!');
        } else if (document.getElementById('APIKey').value.split(",").length != document.getElementById('APIURL').value.split(",").length ||
            document.getElementById('APIURL').value.split(",").length != document.getElementById('ClientIDs').value.split(",").length) {
            show_save_error('You must have the same number of entries in each of the API URL, API key and client IDs fields if you want to use multiple clients!');
        } else if (document.getElementById('HyDownloaderAccessKey').value.split(",").length != document.getElementById('HyDownloaderURL').value.split(",").length ||
            document.getElementById('HyDownloaderURL').value.split(",").length != document.getElementById('HyDClientIDs').value.split(",").length) {
            show_save_error('You must have the same number of entries in each of the hydownloader API URL, hydownloader access key and hydownloader client IDs fields if you want to use multiple hydownloader instances!');
        } else {
            if (!setMultiItemConfig(MenuConfigRaw, updateFreeSpaceText)) {
                show_save_error('The menu configuration text is too long and exceeds the extension API data quota, your settings couldn\'t be saved!');
                return;
            }

            if (!setMultiItemConfig(document.getElementById('PixivWorkDiscoveryQueueArtistBlacklist').value, updateFreeSpaceText, 'PixivWorkDiscoveryQueueArtistBlacklist')) {
                show_save_error('The Pixiv work discovery queue artist blacklist is too long and exceeds the extension API data quota, your settings couldn\'t be saved!');
                return;
            }

            var currClient = document.getElementById('CurrentClient').value;
            if (document.getElementById('ClientIDs').value.split(",").length > 0 && currClient == '') {
                currClient = document.getElementById('ClientIDs').value.split(",")[0];
            }
            var currHyDClient = document.getElementById('HyDCurrentClient').value;
            if (document.getElementById('HyDClientIDs').value.split(",").length > 0 && currHyDClient == '') {
                currHyDClient = document.getElementById('HyDClientIDs').value.split(",")[0];
            }
            hc_storage_set({
                APIKey: document.getElementById('APIKey').value,
                APIURL: document.getElementById('APIURL').value,
                HyDownloaderURL: document.getElementById('HyDownloaderURL').value,
                HyDownloaderAccessKey: document.getElementById('HyDownloaderAccessKey').value,
                ClientIDs: document.getElementById('ClientIDs').value,
                HyDClientIDs: document.getElementById('HyDClientIDs').value,
                RandomTheme: document.getElementById('RandomTheme').value,
                NetworkTimeout: document.getElementById('NetworkTimeout').value,
                DisableThemeRandomization: document.getElementById('DisableThemeRandomization').checked,
                LookupNetworkTimeout: document.getElementById('LookupNetworkTimeout').value,
                SaveValuesInSequentialTagger: document.getElementById('SaveValuesInSequentialTagger').checked,
                InlineLookupURLReplacements: document.getElementById('InlineLookupURLReplacements').value,
                InlineLookupBlacklist: document.getElementById('InlineLookupBlacklist').value,
                InlineLookupPageBlacklist: document.getElementById('InlineLookupPageBlacklist').value,
                InlineLookupPageWhitelist: document.getElementById('InlineLookupPageWhitelist').value,
                AutoCookiesShutupAfterFailure: document.getElementById('AutoCookiesShutupAfterFailure').checked,
                WarnCloudflareCookies: document.getElementById('WarnCloudflareCookies').checked,
                IQDBSendOriginalAlways: document.getElementById('IQDBSendOriginalAlways').checked,
                IQDBSendOriginalNoResult: document.getElementById('IQDBSendOriginalNoResult').checked,
                IQDBSimilarity: document.getElementById('IQDBSimilarity').value,
                IQDB3SendOriginalAlways: document.getElementById('IQDB3SendOriginalAlways').checked,
                IQDB3SendOriginalNoResult: document.getElementById('IQDB3SendOriginalNoResult').checked,
                IQDB3Similarity: document.getElementById('IQDB3Similarity').value,
                SauceNaoSendOriginalAlways: document.getElementById('SauceNaoSendOriginalAlways').checked,
                SauceNaoSendOriginalNoResult: document.getElementById('SauceNaoSendOriginalNoResult').checked,
                SauceNaoSimilarity: document.getElementById('SauceNaoSimilarity').value,
                CompactNotifications: document.getElementById('CompactNotifications').checked,
                PrimaryAPI: document.getElementById('PrimaryAPI').value,
                InlineLinkLookup: document.getElementById('InlineLinkLookup').checked,
                InlineLinkContext: document.getElementById('InlineLinkContext').checked,
                DisableInlineLinks_4chan: document.getElementById('DisableInlineLinks_4chan').checked,
                DisableInlineLinks_8chan: document.getElementById('DisableInlineLinks_8chan').checked,
                DisableInlineLinks_kohlchan: document.getElementById('DisableInlineLinks_kohlchan').checked,
                DisableInlineLinks_shamikooo: document.getElementById('DisableInlineLinks_shamikooo').checked,
                GalleryWarning: document.getElementById('GalleryWarning').checked,
                RandomizeNotificationTitles: document.getElementById('RandomizeNotificationTitles').checked,
                RawJSONMenuConfig: document.getElementById('RawJSONMenuConfig').checked,
                SmolPopup: document.getElementById('SmolPopup').checked,
                ApiCredAutofill: document.getElementById('ApiCredAutofill').checked,
                ExtensionBadgeColor: document.getElementById('ExtensionBadgeColor').value,
                ColorScheme: document.getElementById("ColorScheme").value,
                UIColorMode: hcNormalizeUiColorMode(document.getElementById('UIColorMode').value),
                CookieBlacklist: document.getElementById('CookieBlacklist').value,
                CookieWhitelist: document.getElementById('CookieWhitelist').value,
                AutoCookies: document.getElementById('AutoCookies').checked,
                AutoCookiesDays: document.getElementById('AutoCookiesDays').value,
                AutoCookiesDomains: document.getElementById('AutoCookiesDomains').value,
                AutoCookiesKeepSessionCookies: document.getElementById('AutoCookiesKeepSessionCookies').checked,
                AutoCookiesNotify: document.getElementById('AutoCookiesNotify').checked,
                Snow: document.getElementById('Snow').checked,
                Sakura: document.getElementById('Sakura').checked,
                Live2DInteraction: document.getElementById('Live2DInteraction').checked,
                TagInputSeparator: document.getElementById('TagInputSeparator').value,
                AlwaysAddTags: document.getElementById('AlwaysAddTags').value,
                InlineLookupLimit: document.getElementById('InlineLookupLimit').value,
                DefaultPage: document.getElementById('DefaultPage').value,
                AutoMatchPageByDomain: document.getElementById('AutoMatchPageByDomain').checked,
                InlineLinkOpacity: document.getElementById('InlineLinkOpacity').value,
                AllowOpacity: document.getElementById('AllowOpacity').checked,
                SentURLFeedback: document.getElementById('SentURLFeedback').checked,
                AllowBorders: document.getElementById('AllowBorders').checked,
                LimitedInlineLinkLookup: document.getElementById('LimitedInlineLinkLookup').checked,
                InlineLookupURLStrictMode: document.getElementById('InlineLookupURLStrictMode').checked,
                AllowInlineTags: document.getElementById('AllowInlineTags').checked,
                RedBorderColor: document.getElementById('RedBorderColor').value,
                RedBorderColorDupe: document.getElementById('RedBorderColorDupe').value,
                GreenBorderColor: document.getElementById('GreenBorderColor').value,
                YellowBorderColor: document.getElementById('YellowBorderColor').value,
                YellowBorderColorDupe: document.getElementById('YellowBorderColorDupe').value,
                BlueBorderColor: document.getElementById('BlueBorderColor').value,
                SilverBorderColor: document.getElementById('SilverBorderColor').value,
                InlineLookupCSSFound: document.getElementById('InlineLookupCSSFound').value,
                InlineLookupCSSDeleted: document.getElementById('InlineLookupCSSDeleted').value,
                InlineLookupCSSMixed: document.getElementById('InlineLookupCSSMixed').value,
                InlineLookupCSSDeletedDupe: document.getElementById('InlineLookupCSSDeletedDupe').value,
                InlineLookupCSSMixedDupe: document.getElementById('InlineLookupCSSMixedDupe').value,
                InlineLookupCSSAnchor: document.getElementById('InlineLookupCSSAnchor').value,
                InlineLookupCSSHighlight: document.getElementById('InlineLookupCSSHighlight').value,
                InlineLookupCSSSubscribed: document.getElementById('InlineLookupCSSSubscribed').value,
                SubAskForStartPaused: document.getElementById('SubAskForStartPaused').checked,
                SubAskForCheckInterval: document.getElementById('SubAskForCheckInterval').checked,
                SubAskForAdditionalTags: document.getElementById('SubAskForAdditionalTags').checked,
                SubAskForAbortAfter: document.getElementById('SubAskForAbortAfter').checked,
                SubDefaultStartPaused: document.getElementById('SubDefaultStartPaused').checked,
                SubDefaultCheckInterval: document.getElementById('SubDefaultCheckInterval').value,
                SubDefaultAdditionalTags: document.getElementById('SubDefaultAdditionalTags').value,
                SubDefaultAbortAfter: document.getElementById('SubDefaultAbortAfter').value,
                MyTagList: document.getElementById('MyTagList').value.split("\n").filter(line => line.trim() !== ''),
                InlineIcons: document.getElementById('InlineIcons').checked,
                LimitedInlineIcons: document.getElementById('LimitedInlineIcons').checked,
                InlineIconsPageWhitelist: document.getElementById('InlineIconsPageWhitelist').value,
                InlineIconsPageBlacklist: document.getElementById('InlineIconsPageBlacklist').value,
                InlineIconsWhitelist: document.getElementById('InlineIconsWhitelist').value,
                InlineIconsBlacklist: document.getElementById('InlineIconsBlacklist').value,
                InlineIconsStylesheet: document.getElementById('InlineIconsStylesheet').value,
                InlineIconsMinWidth: document.getElementById('InlineIconsMinWidth').value,
                InlineIconsMinHeight: document.getElementById('InlineIconsMinHeight').value
            }, function() {
                chrome.storage.local.set({
                    DoNotSyncCurrentClient: document.getElementById('DoNotSyncCurrentClient').checked,
                    DoNotSyncServiceKeyMappings: document.getElementById('DoNotSyncServiceKeyMappings').checked,
                    CurrentClient: currClient,
                    HyDCurrentClient: currHyDClient,
                    ServiceKeyMappings: document.getElementById('ServiceKeyMappings').value
                }, function() {
                    let final_callback = function() {
                        menu_error("");
                        chrome.runtime.sendMessage({ what: "recreateMenus" }, function() {
                            if (chrome.runtime.lastError) {
                                recreate_menus();
                            }
                        });
                        // Show the saved color mode right away on this page.
                        hcApplyUiColorMode(hcEffectiveUiColorMode(
                            document.getElementById('UIColorMode').value,
                            document.documentElement.getAttribute('data-hc-theme') || document.getElementById('ColorScheme').value
                        ), document, hcLocalStorage());
                        status.textContent = 'Settings saved successfully!';
                        setTimeout(function() {
                            status.textContent = '';
                        }, 2250);
                    };

                    let saveServiceKeyMappingsCallback = function() {
                      if(document.getElementById('DoNotSyncServiceKeyMappings').checked) {
                        final_callback();
                      } else {
                        hc_storage_set({
                            ServiceKeyMappings: document.getElementById('ServiceKeyMappings').value,
                        }, final_callback);
                      }
                    }

                    if(document.getElementById('DoNotSyncCurrentClient').checked) {
                        saveServiceKeyMappingsCallback();
                    } else {
                        hc_storage_set({
                            CurrentClient: currClient,
                            HyDCurrentClient: currHyDClient
                        }, saveServiceKeyMappingsCallback);
                    }
                });
            });
        }
    });
    });
}

let opts = {
            APIKey: DEFAULT_API_KEY,
            APIURL: DEFAULT_API_URL,
            HyDownloaderAccessKey: DEFAULT_HYDOWNLOADER_ACCESS_KEY,
            HyDownloaderURL: DEFAULT_HYDOWNLOADER_URL,
            ClientIDs: DEFAULT_CLIENT_IDS,
            HyDClientIDs: DEFAULT_HYDOWNLOADER_CLIENT_IDS,
            RandomTheme: DEFAULT_RANDOM_THEME,
            NetworkTimeout: DEFAULT_NETWORK_TIMEOUT,
            DisableThemeRandomization: DEFAULT_DISABLE_THEME_RANDOMIZATION,
            LookupNetworkTimeout: DEFAULT_LOOKUP_NETWORK_TIMEOUT,
            SaveValuesInSequentialTagger: DEFAULT_SAVE_VALUES_IN_SEQUENTIAL_TAGGER,
            InlineLookupURLReplacements: DEFAULT_INLINE_LOOKUP_URL_REPLACEMENTS,
            InlineLookupBlacklist: DEFAULT_INLINE_LOOKUP_BLACKLIST,
            InlineLookupPageBlacklist: DEFAULT_INLINE_LOOKUP_PAGE_BLACKLIST,
            InlineLookupPageWhitelist: DEFAULT_INLINE_LOOKUP_PAGE_WHITELIST,
            AutoCookiesShutupAfterFailure: DEFAULT_AUTOCOOKIES_SHUTUP,
            WarnCloudflareCookies: DEFAULT_WARN_CLOUDFLARE_COOKIES,
            CurrentClient: DEFAULT_CURRENT_CLIENT,
            HyDCurrentClient: DEFAULT_HYDOWNLOADER_CURRENT_CLIENT,
            IQDBSendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
            IQDBSendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
            IQDBSimilarity: DEFAULT_IQDB_SIMILARITY,
            IQDB3SendOriginalAlways: DEFAULT_IQDB3_SEND_ORIGINAL_ALWAYS,
            IQDB3SendOriginalNoResult: DEFAULT_IQDB3_SEND_ORIGINAL_NO_RESULT,
            IQDB3Similarity: DEFAULT_IQDB3_SIMILARITY,
            SauceNaoSendOriginalAlways: DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS,
            SauceNaoSendOriginalNoResult: DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT,
            SauceNaoSimilarity: DEFAULT_SAUCENAO_SIMILARITY,
            CompactNotifications: DEFAULT_COMPACT_NOTIFICATIONS,
            PrimaryAPI: DEFAULT_PRIMARY_API,
            InlineLinkLookup: DEFAULT_INLINE_LINK_LOOKUP,
            InlineLinkContext: DEFAULT_INLINE_LINK_CONTEXT,
            DisableInlineLinks_4chan: DEFAULT_DISABLE_INLINE_LINKS_4CHAN,
            DisableInlineLinks_8chan: DEFAULT_DISABLE_INLINE_LINKS_8CHAN,
            DisableInlineLinks_kohlchan: DEFAULT_DISABLE_INLINE_LINKS_KOHLCHAN,
            DisableInlineLinks_shamikooo: DEFAULT_DISABLE_INLINE_LINKS_SHAMIKOOO,
            GalleryWarning: DEFAULT_GALLERY_WARNING,
            RandomizeNotificationTitles: DEFAULT_RANDOMIZE_NOTIFICATION_TITLES,
            RawJSONMenuConfig: DEFAULT_RAW_JSON_MENU_CONFIG,
            SmolPopup: DEFAULT_SMOL_POPUP,
            ApiCredAutofill: DEFAULT_API_CRED_AUTOFILL,
            ExtensionBadgeColor: DEFAULT_EXTENSION_BADGE_COLOR,
            ColorScheme: DEFAULT_COLOR_SCHEME,
            UIColorMode: DEFAULT_UI_COLOR_MODE,
            CookieBlacklist: DEFAULT_COOKIE_BLACKLIST,
            CookieWhitelist: DEFAULT_COOKIE_WHITELIST,
            AutoCookies: DEFAULT_AUTOCOOKIES,
            AutoCookiesDays: DEFAULT_AUTOCOOKIES_DAYS,
            AutoCookiesDomains: DEFAULT_AUTOCOOKIES_DOMAINS,
            AutoCookiesKeepSessionCookies: DEFAULT_AUTOCOOKIES_KEEP_SESSION_COOKIES,
            AutoCookiesNotify: DEFAULT_AUTOCOOKIES_NOTIFY,
            Snow: DEFAULT_SNOW,
            Sakura: DEFAULT_SAKURA,
            Live2DInteraction: DEFAULT_LIVE2D_INTERACTION,
            TagInputSeparator: DEFAULT_TAG_INPUT_SEPARATOR,
            AlwaysAddTags: DEFAULT_ALWAYS_ADD_TAGS,
            DefaultPage: DEFAULT_DEFAULT_PAGE,
            AutoMatchPageByDomain: DEFAULT_AUTO_MATCH_PAGE_BY_DOMAIN,
            InlineLookupLimit: DEFAULT_INLINE_LOOKUP_LIMIT,
            InlineLinkOpacity: DEFAULT_INLINE_LINK_OPACITY,
            AllowOpacity: DEFAULT_ALLOW_OPACITY,
            SentURLFeedback: DEFAULT_SENT_URL_FEEDBACK,
            AllowInlineTags: DEFAULT_ALLOW_INLINE_TAGS,
            AllowBorders: DEFAULT_ALLOW_BORDERS,
            InlineLookupURLStrictMode: DEFAULT_INLINE_LOOKUP_URL_STRICT_MODE,
            LimitedInlineLinkLookup: DEFAULT_LIMITED_INLINE_LINK_LOOKUP,
            RedBorderColor: DEFAULT_RED_BORDER_COLOR,
            RedBorderColorDupe: DEFAULT_RED_BORDER_COLOR,
            GreenBorderColor: DEFAULT_GREEN_BORDER_COLOR,
            YellowBorderColor: DEFAULT_YELLOW_BORDER_COLOR,
            YellowBorderColorDupe: DEFAULT_YELLOW_BORDER_COLOR,
            BlueBorderColor: DEFAULT_BLUE_BORDER_COLOR,
            SilverBorderColor: DEFAULT_SILVER_BORDER_COLOR,
            InlineLookupCSSFound: DEFAULT_INLINE_LOOKUP_CSS_FOUND,
            InlineLookupCSSMixed: DEFAULT_INLINE_LOOKUP_CSS_MIXED,
            InlineLookupCSSDeleted: DEFAULT_INLINE_LOOKUP_CSS_DELETED,
            InlineLookupCSSMixedDupe: DEFAULT_INLINE_LOOKUP_CSS_MIXED,
            InlineLookupCSSDeletedDupe: DEFAULT_INLINE_LOOKUP_CSS_DELETED,
            InlineLookupCSSAnchor: DEFAULT_INLINE_LOOKUP_CSS_ANCHOR,
            InlineLookupCSSHighlight: DEFAULT_INLINE_LOOKUP_CSS_HIGHLIGHT,
            InlineLookupCSSSubscribed: DEFAULT_INLINE_LOOKUP_CSS_SUBSCRIBED,
            ServiceKeyMappings: DEFAULT_SERVICE_KEY_MAPPINGS,
            SubAskForStartPaused: DEFAULT_SUB_ASK_FOR_START_PAUSED,
            SubAskForCheckInterval: DEFAULT_SUB_ASK_FOR_CHECK_INTERVAL,
            SubAskForAdditionalTags: DEFAULT_SUB_ASK_FOR_ADDITIONAL_TAGS,
            SubAskForAbortAfter: DEFAULT_SUB_ASK_FOR_ABORT_AFTER,
            SubDefaultStartPaused: DEFAULT_SUB_DEFAULT_START_PAUSED,
            SubDefaultCheckInterval: DEFAULT_SUB_DEFAULT_CHECK_INTERVAL,
            SubDefaultAdditionalTags: DEFAULT_SUB_DEFAULT_ADDITIONAL_TAGS,
            SubDefaultAbortAfter: DEFAULT_SUB_DEFAULT_ABORT_AFTER,
            MyTagList: DEFAULT_MY_TAGS,
            InlineIcons: DEFAULT_INLINE_ICONS,
            LimitedInlineIcons: DEFAULT_LIMITED_INLINE_ICONS,
            InlineIconsPageWhitelist: DEFAULT_INLINE_ICONS_PAGE_WHITELIST,
            InlineIconsPageBlacklist: DEFAULT_INLINE_ICONS_PAGE_BLACKLIST,
            InlineIconsWhitelist: DEFAULT_INLINE_ICONS_WHITELIST,
            InlineIconsBlacklist: DEFAULT_INLINE_ICONS_BLACKLIST,
            InlineIconsStylesheet: DEFAULT_INLINE_ICONS_STYLESHEET,
            InlineIconsMinWidth: DEFAULT_INLINE_ICONS_MIN_WIDTH,
            InlineIconsMinHeight: DEFAULT_INLINE_ICONS_MIN_HEIGHT
        }

let local_opts = {
                DoNotSyncCurrentClient: DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT,
                DoNotSyncServiceKeyMappings: DEFAULT_DO_NOT_SYNC_SERVICE_KEY_MAPPINGS,
                CurrentClient: DEFAULT_CURRENT_CLIENT,
                HyDCurrentClient: DEFAULT_HYDOWNLOADER_CURRENT_CLIENT,
                ServiceKeyMappings: DEFAULT_SERVICE_KEY_MAPPINGS,
                DoNotSync: DEFAULT_DO_NOT_SYNC
            }

function get_all_options(callback) {
    getMultiItemConfig(function(MenuConfigRaw) {
        hc_storage_get(opts, function(items) {
            chrome.storage.local.get(local_opts, function(local_items) {
                items['MenuConfigRaw'] = MenuConfigRaw;
                items.DoNotSyncCurrentClient = local_items.DoNotSyncCurrentClient;
                if(local_items.DoNotSyncCurrentClient) {
                    items.CurrentClient = local_items.CurrentClient;
                    items.HyDCurrentClient = local_items.HyDCurrentClient;
                }
                if(local_items.DoNotSyncServiceKeyMappings) {
                    items.ServiceKeyMappings = local_items.ServiceKeyMappings;
                }
                items.DoNotSync = local_items.DoNotSync;

                getMultiItemConfig(config => {
                    items.PixivWorkDiscoveryQueueArtistBlacklist = config;

                    callback(items);
                }, 'PixivWorkDiscoveryQueueArtistBlacklist');
            });
        });
    });
}

function restore_options(items) {
            document.getElementById('APIKey').value = items.APIKey;
            document.getElementById('APIURL').value = items.APIURL;
            document.getElementById('HyDownloaderAccessKey').value = items.HyDownloaderAccessKey;
            document.getElementById('HyDownloaderURL').value = items.HyDownloaderURL;
            document.getElementById('ClientIDs').value = items.ClientIDs;
            document.getElementById('HyDClientIDs').value = items.HyDClientIDs;
            document.getElementById('RandomTheme').value = items.RandomTheme;
            document.getElementById('NetworkTimeout').value = items.NetworkTimeout;
            document.getElementById('DisableThemeRandomization').checked = items.DisableThemeRandomization;
            document.getElementById('LookupNetworkTimeout').value = items.LookupNetworkTimeout;
            document.getElementById('SaveValuesInSequentialTagger').checked = items.SaveValuesInSequentialTagger;
            document.getElementById('InlineLookupURLReplacements').value = items.InlineLookupURLReplacements;
            document.getElementById('InlineLookupBlacklist').value = items.InlineLookupBlacklist;
            document.getElementById('InlineLookupPageBlacklist').value = items.InlineLookupPageBlacklist;
            document.getElementById('InlineLookupPageWhitelist').value = items.InlineLookupPageWhitelist;
            document.getElementById('AutoCookiesShutupAfterFailure').checked = items.AutoCookiesShutupAfterFailure;
            document.getElementById('WarnCloudflareCookies').checked = items.WarnCloudflareCookies;
            document.getElementById('CurrentClient').value = items.CurrentClient;
            document.getElementById('ServiceKeyMappings').value = items.ServiceKeyMappings;
            document.getElementById('DoNotSyncServiceKeyMappings').checked = items.DoNotSyncServiceKeyMappings;
            document.getElementById('HyDCurrentClient').value = items.HyDCurrentClient;
            document.getElementById('IQDBSendOriginalAlways').checked = items.IQDBSendOriginalAlways;
            document.getElementById('IQDBSendOriginalNoResult').checked = items.IQDBSendOriginalNoResult;
            document.getElementById('IQDBSimilarity').value = items.IQDBSimilarity;
            document.getElementById('IQDB3SendOriginalAlways').checked = items.IQDB3SendOriginalAlways;
            document.getElementById('IQDB3SendOriginalNoResult').checked = items.IQDB3SendOriginalNoResult;
            document.getElementById('IQDB3Similarity').value = items.IQDB3Similarity;
            document.getElementById('SauceNaoSendOriginalAlways').checked = items.SauceNaoSendOriginalAlways;
            document.getElementById('SauceNaoSendOriginalNoResult').checked = items.SauceNaoSendOriginalNoResult;
            document.getElementById('SauceNaoSimilarity').value = items.SauceNaoSimilarity;
            if (items.RawJSONMenuConfig) {
                document.getElementById('MenuConfig').value = items.MenuConfigRaw;
            } else {
                document.getElementById('MenuConfig').value = json_to_simplified_config(items.MenuConfigRaw);
            }
            document.getElementById('CompactNotifications').checked = items.CompactNotifications;
            document.getElementById('InlineLinkLookup').checked = items.InlineLinkLookup;
            document.getElementById('PrimaryAPI').value = items.PrimaryAPI;
            document.getElementById('InlineLinkContext').checked = items.InlineLinkContext;
            document.getElementById('DisableInlineLinks_4chan').checked = items.DisableInlineLinks_4chan;
            document.getElementById('DisableInlineLinks_8chan').checked = items.DisableInlineLinks_8chan;
            document.getElementById('DisableInlineLinks_kohlchan').checked = items.DisableInlineLinks_kohlchan;
            document.getElementById('DisableInlineLinks_shamikooo').checked = items.DisableInlineLinks_shamikooo;
            document.getElementById('GalleryWarning').checked = items.GalleryWarning;
            document.getElementById('RandomizeNotificationTitles').checked = items.RandomizeNotificationTitles;
            document.getElementById('RawJSONMenuConfig').checked = items.RawJSONMenuConfig;
            document.getElementById('SmolPopup').checked = items.SmolPopup;
            document.getElementById('ApiCredAutofill').checked = items.ApiCredAutofill;
            document.getElementById('DoNotSyncCurrentClient').checked = items.DoNotSyncCurrentClient;
            document.getElementById('ExtensionBadgeColor').value = items.ExtensionBadgeColor;
            document.getElementById('ColorScheme').value = items.ColorScheme;
            document.getElementById('UIColorMode').value = hcNormalizeUiColorMode(items.UIColorMode);
            document.getElementById('AutoCookies').checked = items.AutoCookies;
            document.getElementById('AutoCookiesDays').value = items.AutoCookiesDays;
            document.getElementById('AutoCookiesDomains').value = items.AutoCookiesDomains;
            document.getElementById('CookieBlacklist').value = items.CookieBlacklist;
            document.getElementById('CookieWhitelist').value = items.CookieWhitelist;
            document.getElementById('AutoCookiesKeepSessionCookies').checked = items.AutoCookiesKeepSessionCookies;
            document.getElementById('AutoCookiesNotify').checked = items.AutoCookiesNotify;
            document.getElementById('PixivWorkDiscoveryQueueArtistBlacklist').value = items.PixivWorkDiscoveryQueueArtistBlacklist || DEFAULT_PIXIV_WORK_DISCOVERY_QUEUE_ARTIST_BLACKLIST;
            document.getElementById('Snow').checked = items.Snow;
            document.getElementById('Sakura').checked = items.Sakura;
            document.getElementById('Live2DInteraction').checked = items.Live2DInteraction;
            document.getElementById('TagInputSeparator').value = items.TagInputSeparator;
            document.getElementById('AlwaysAddTags').value = items.AlwaysAddTags;
            document.getElementById('DefaultPage').value = items.DefaultPage;
            document.getElementById('AutoMatchPageByDomain').checked = items.AutoMatchPageByDomain;
            document.getElementById('InlineLookupLimit').value = items.InlineLookupLimit;
            document.getElementById('InlineLinkOpacity').value = items.InlineLinkOpacity;
            document.getElementById('AllowOpacity').checked = items.AllowOpacity;
            document.getElementById('SentURLFeedback').checked = items.SentURLFeedback;
            document.getElementById('AllowBorders').checked = items.AllowBorders;
            document.getElementById('InlineLookupURLStrictMode').checked = items.InlineLookupURLStrictMode;
            document.getElementById('LimitedInlineLinkLookup').checked = items.LimitedInlineLinkLookup;
            document.getElementById('AllowInlineTags').checked = items.AllowInlineTags;
            document.getElementById('RedBorderColor').value = items.RedBorderColor;
            document.getElementById('RedBorderColorDupe').value = items.RedBorderColorDupe;
            document.getElementById('GreenBorderColor').value = items.GreenBorderColor;
            document.getElementById('YellowBorderColor').value = items.YellowBorderColor;
            document.getElementById('YellowBorderColorDupe').value = items.YellowBorderColorDupe;
            document.getElementById('BlueBorderColor').value = items.BlueBorderColor;
            document.getElementById('SilverBorderColor').value = items.SilverBorderColor;
            document.getElementById('InlineLookupCSSDeleted').value = items.InlineLookupCSSDeleted;
            document.getElementById('InlineLookupCSSMixed').value = items.InlineLookupCSSMixed;
            document.getElementById('InlineLookupCSSDeletedDupe').value = items.InlineLookupCSSDeletedDupe;
            document.getElementById('InlineLookupCSSMixedDupe').value = items.InlineLookupCSSMixedDupe;
            document.getElementById('InlineLookupCSSFound').value = items.InlineLookupCSSFound;
            document.getElementById('InlineLookupCSSHighlight').value = items.InlineLookupCSSHighlight;
            document.getElementById('InlineLookupCSSAnchor').value = items.InlineLookupCSSAnchor;
            document.getElementById('InlineLookupCSSSubscribed').value = items.InlineLookupCSSSubscribed;
            document.getElementById('SubAskForStartPaused').checked = items.SubAskForStartPaused;
            document.getElementById('SubAskForCheckInterval').checked = items.SubAskForCheckInterval;
            document.getElementById('SubAskForAdditionalTags').checked = items.SubAskForAdditionalTags;
            document.getElementById('SubAskForAbortAfter').checked = items.SubAskForAbortAfter;
            document.getElementById('SubDefaultStartPaused').checked = items.SubDefaultStartPaused;
            document.getElementById('SubDefaultCheckInterval').value = items.SubDefaultCheckInterval;
            document.getElementById('SubDefaultAdditionalTags').value = items.SubDefaultAdditionalTags;
            document.getElementById('SubDefaultAbortAfter').value = items.SubDefaultAbortAfter;
            document.getElementById('DoNotSync').checked = items.DoNotSync;
            document.getElementById('MyTagList').value = Array.isArray(items.MyTagList) ? items.MyTagList.filter(line => line.trim() !== '').join('\n') : DEFAULT_MY_TAGS.join('\n');
            document.getElementById('InlineIcons').checked = items.InlineIcons;
            document.getElementById('LimitedInlineIcons').checked = items.LimitedInlineIcons;
            document.getElementById('InlineIconsPageWhitelist').value = items.InlineIconsPageWhitelist;
            document.getElementById('InlineIconsPageBlacklist').value = items.InlineIconsPageBlacklist;
            document.getElementById('InlineIconsWhitelist').value = items.InlineIconsWhitelist;
            document.getElementById('InlineIconsBlacklist').value = items.InlineIconsBlacklist;
            document.getElementById('InlineIconsStylesheet').value = items.InlineIconsStylesheet;
            document.getElementById('InlineIconsMinWidth').value = items.InlineIconsMinWidth;
            document.getElementById('InlineIconsMinHeight').value = items.InlineIconsMinHeight;
}

function restore_options_from_config() {
    get_all_options(restore_options);
}

function open_file_input() {
    document.getElementById('file').click();
}

function export_options() {
    get_all_options(function(items) {
        var obj = URL.createObjectURL(new Blob([JSON.stringify(items)], {
            type: 'text/json'
        }));
        var conflictAction = 'prompt';
        chrome.downloads.download({
            url: obj,
            filename: 'hydrus-companion-settings.json',
            conflictAction: conflictAction,
            saveAs: true
        }, function(dlid) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
        });
    });
}

function import_options(evt) {
    get_all_options(function(settings) {
        var files = document.getElementById("file").files;
        var status = document.getElementById("status");

        if(files.length == 1) {
            try {
                var reader = new FileReader();
                reader.onload = function(e) {
                    var loaded_settings = JSON.parse(reader.result);
                    for (var key in loaded_settings) {
                        settings[key] = loaded_settings[key];
                    }
                    restore_options(settings);
                    status.innerHTML = "Settings imported from JSON file. You still need to save them before they will take effect.";
                }
                reader.readAsText(files[0]);
            } catch (error) {
                status.innerHTML = "Error while importing settings: "+error;
            }
    }
    });
}

function reset_settings(evt) {
    let all_opts = {...opts, ...local_opts};
    all_opts.MenuConfigRaw = DEFAULT_MENU_CONFIG;
    restore_options(all_opts);
    var status = document.getElementById("status");
    status.innerHTML = "Settings reset to default. You still need to save them before they will take effect.";
}

function updateFreeSpaceText() {
    getFreeItemSpace((used) => {
        const quota = chrome.storage.sync.QUOTA_BYTES || 102400; //See https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/storage/sync
        const pct = Math.round(used / quota * 100 * 100) / 100;
        document.getElementById('config-storage-used').innerHTML = `The size of the configuration (from the various input fields below) is limited by the browser's hardcoded storage size limit. The currently stored configuration uses ${used} bytes (${pct}%) out of the ${quota} bytes available. If you try to save a configuration that takes up more space than this limit, the save will fail.`;
    });
}

function test_access() {
    withCurrentClientCredentials(function(items) {
        let apiver = document.getElementById('apiver');
        let apistatus = document.getElementById('apistatus');
        let hydrusver = document.getElementById('hydrusver');
        let hydapiver = document.getElementById('hydapiver');

        if(items.APIKey.length > 0) {
          apistatus.textContent = 'Waiting for response from Hydrus...';
          apiver.textContent = '';
          hydrusver.textContent = '';
          let api_ver_xhr = new FetchXMLHttpRequest();
          try {
              api_ver_xhr.open("GET", items.APIURL + '/api_version', true);
              api_ver_xhr.onload = (e) => {
                      if (api_ver_xhr.status == 200) {
                          let resp = JSON.parse(api_ver_xhr.responseText);
                          apiver.textContent = 'Hydrus API version: ' + resp["version"];
                          if(resp.hasOwnProperty('hydrus_version')) {
                              hydrusver.textContent = 'Hydrus version: ' + resp["hydrus_version"];
                          }
                      } else {
                          apiver.textContent = `Something went wrong while querying Hydrus API version (HTTP status code: ${api_ver_xhr.status}), check your API URL and that Hydrus is running!${apiErrorDetails(api_ver_xhr)}`;
                      }
              };
              api_ver_xhr.onerror = (e) => {
                  apiver.textContent = 'A network error occurred while querying Hydrus API version.' + apiErrorDetails(api_ver_xhr);
              }
              api_ver_xhr.timeout = items.NetworkTimeout;
              api_ver_xhr.ontimeout = (e) => {
                  apiver.textContent = 'Timeout while querying Hydrus API version.'
              }
              api_ver_xhr.send();
          } catch (error) {
              apiver.textContent = 'Error while querying Hydrus API version: ' + error;
              hydrusver.textContent = '';
          }

          let api_key_xhr = new FetchXMLHttpRequest();
          try {
              api_key_xhr.open("GET", items.APIURL + '/verify_access_key', true);
              api_key_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", items.APIKey);
              api_key_xhr.onload = (e) => {
                      if (api_key_xhr.status == 200) {
                          apistatus.textContent = JSON.parse(api_key_xhr.responseText)['human_description'];
                      } else {
                          apistatus.textContent = `Something went wrong while querying Hydrus API permissions (HTTP status code: ${api_key_xhr.status}), check your settings and that Hydrus is running!${apiErrorDetails(api_key_xhr)}`;
                      }
              };
              api_key_xhr.onerror = (e) => {
                  apistatus.textContent = `A network error occurred while querying Hydrus API permissions.${apiErrorDetails(api_key_xhr)}`
              }
              api_key_xhr.timeout = items.NetworkTimeout;
              api_key_xhr.ontimeout = (e) => {
                  apistatus.textContent = 'Timeout while querying Hydrus API permissions.'
              }
              api_key_xhr.send();
          } catch (error) {
              apistatus.textContent = 'Error while querying Hydrus API permissions: ' + error;
          }
        } else {
          apistatus.textContent = 'No Hydrus API access key set, not testing Hydrus API access.';
          apiver.textContent = '';
          hydrusver.textContent = '';
        }

        if(items.HyDownloaderAccessKey.length > 0) {
            hydapiver.textContent = 'Waiting for response from hydownloader...';
            let hyd_ver_xhr = new FetchXMLHttpRequest();
            try {
                hyd_ver_xhr.open("POST", items.HyDownloaderURL + '/api_version', true);
                hyd_ver_xhr.setRequestHeader("HyDownloader-Access-Key", items.HyDownloaderAccessKey);
                hyd_ver_xhr.onload = (e) => {
                    if (hyd_ver_xhr.status == 200) {
                        hydapiver.textContent = 'hydownloader API version: ' + JSON.parse(hyd_ver_xhr.responseText)["version"];
                    } else {
                        hydapiver.textContent = `Something went wrong while querying hydownloader API version (HTTP status code: ${hyd_ver_xhr.status}), check your hydownloader URL and that the hydownloader daemon is running!${apiErrorDetails(hyd_ver_xhr)}`;
                    }
                };
                hyd_ver_xhr.onerror = (e) => {
                    hydapiver.textContent = `A network error occurred while querying hydownloader API version.${apiErrorDetails(hyd_ver_xhr)}`
                }
                hyd_ver_xhr.timeout = items.NetworkTimeout;
                hyd_ver_xhr.ontimeout = (e) => {
                    hydapiver.textContent = 'Timeout while querying hydownloader API version.'
                }
                hyd_ver_xhr.send();
            } catch (error) {
                hydapiver.textContent = 'Error while querying hydownloader API version: ' + error;
            }
        } else {
          hydapiver.textContent = 'No hydownloader access key set, not testing hydownloader API access.';
        }
    });
}

// ---------------------------------------------------------------------------
// "Fetch services from Hydrus" helper (GET /get_services)
// ---------------------------------------------------------------------------

// Hydrus service types that can be used in the tag service name/key mappings.
const HYDRUS_TAG_SERVICE_TYPES = [5, 0]; // LOCAL_TAG, TAG_REPOSITORY

// Credentials from the (possibly unsaved) form fields, resolved for the current client
// the same way withCurrentClientCredentials() does for saved settings.
function getFormClientCredentials() {
    const splitField = id => document.getElementById(id).value.split(',').map(s => s.trim());
    const api_urls = splitField('APIURL');
    const api_keys = splitField('APIKey');
    const client_ids = splitField('ClientIDs');
    const curr_client = document.getElementById('CurrentClient').value.trim();
    let idx = client_ids.indexOf(curr_client);
    if (curr_client === '' || idx < 0) idx = 0;
    let apiurl = api_urls[idx] || '';
    while (apiurl.slice(-1) === '/') apiurl = apiurl.slice(0, -1);
    return { apiurl: apiurl, apikey: api_keys[idx] || '', idx: idx, clientId: client_ids[idx] || '' };
}

// Normalize a /get_services response into [{key, name, type, type_pretty}].
// Modern Hydrus returns a 'services' object keyed by service key; older versions only
// return per-category lists ('local_tags', 'tag_repositories', ...) with 'service_key'.
function normalizeHydrusServices(resp) {
    const result = [];
    const seen = new Set();
    const add = (key, s) => {
        if (!key || seen.has(key) || !s || typeof s.name !== 'string') return;
        seen.add(key);
        result.push({ key: key, name: s.name, type: s.type, type_pretty: s.type_pretty || ('type ' + s.type) });
    };
    if (resp && resp.services && typeof resp.services === 'object' && !Array.isArray(resp.services)) {
        for (const key of Object.keys(resp.services)) add(key, resp.services[key]);
    }
    if (result.length === 0 && resp && typeof resp === 'object') {
        for (const value of Object.values(resp)) {
            if (!Array.isArray(value)) continue;
            for (const s of value) if (s && s.service_key) add(s.service_key, s);
        }
    }
    return result;
}

function parseMappingsTextarea() {
    const mapping = {};
    for (let line of document.getElementById('ServiceKeyMappings').value.split('\n')) {
        line = line.trim();
        if (line.length === 0 || line.indexOf(':') === -1) continue;
        const parts = line.split(':');
        const key = parts.pop().trim();
        mapping[parts.join(':').trim()] = key;
    }
    return mapping;
}

// Append "name: key" to the mappings textarea unless the name is already mapped.
function addServiceMapping(service) {
    const existing = parseMappingsTextarea();
    if (existing.hasOwnProperty(service.name)) {
        return existing[service.name] === service.key ? 'present' : 'conflict';
    }
    const textarea = document.getElementById('ServiceKeyMappings');
    const value = textarea.value.replace(/\s+$/, '');
    textarea.value = (value.length > 0 ? value + '\n' : '') + service.name + ': ' + service.key;
    return 'added';
}

function describeMappingResult(service, result) {
    if (result === 'added') return 'Added mapping for "' + service.name + '". Save settings to keep it.';
    if (result === 'present') return '"' + service.name + '" is already mapped to this key.';
    return '"' + service.name + '" is already mapped to a different key; left unchanged (edit it by hand if needed).';
}

function copyServiceKey(key, input, status) {
    const done = () => { status.textContent = 'Service key copied to clipboard.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(key).then(done, () => {
            input.select();
            status.textContent = 'Could not access the clipboard; the key is selected, press Ctrl+C to copy it.';
        });
    } else {
        input.select();
        status.textContent = 'The key is selected, press Ctrl+C to copy it.';
    }
}

function renderHydrusServices(services, status) {
    const container = document.getElementById('HydrusServicesList');
    container.replaceChildren();
    container.style.display = 'block';

    const tagServices = services.filter(s => HYDRUS_TAG_SERVICE_TYPES.includes(s.type));
    const otherServices = services.filter(s => !HYDRUS_TAG_SERVICE_TYPES.includes(s.type));

    if (tagServices.length > 0) {
        const addAll = document.createElement('button');
        addAll.type = 'button';
        addAll.textContent = 'Add all tag services to mappings';
        addAll.addEventListener('click', () => {
            let added = 0;
            const conflicts = [];
            for (const s of tagServices) {
                const r = addServiceMapping(s);
                if (r === 'added') added++;
                if (r === 'conflict') conflicts.push(s.name);
            }
            status.textContent = 'Added ' + added + ' mapping(s).' +
                (conflicts.length ? ' Left unchanged (already mapped to a different key): ' + conflicts.join(', ') + '.' : '') +
                (added ? ' Save settings to keep them.' : '');
        });
        container.appendChild(addAll);
    }

    const table = document.createElement('table');
    table.style.width = '100%';
    table.style.fontSize = 'small';
    const header = table.insertRow();
    for (const h of ['Name', 'Type', 'Service key', '']) {
        const th = document.createElement('th');
        th.textContent = h;
        th.style.textAlign = 'left';
        header.appendChild(th);
    }
    for (const s of tagServices.concat(otherServices)) {
        const row = table.insertRow();
        row.insertCell().textContent = s.name;
        row.insertCell().textContent = s.type_pretty;
        const keyInput = document.createElement('input');
        keyInput.type = 'text';
        keyInput.readOnly = true;
        keyInput.value = s.key;
        keyInput.style.width = '100%';
        keyInput.style.fontFamily = 'monospace';
        keyInput.addEventListener('focus', () => keyInput.select());
        row.insertCell().appendChild(keyInput);
        const actions = row.insertCell();
        actions.style.whiteSpace = 'nowrap';
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.textContent = 'Copy key';
        copyBtn.addEventListener('click', () => copyServiceKey(s.key, keyInput, status));
        actions.appendChild(copyBtn);
        if (HYDRUS_TAG_SERVICE_TYPES.includes(s.type)) {
            const addBtn = document.createElement('button');
            addBtn.type = 'button';
            addBtn.textContent = 'Add to mappings';
            addBtn.addEventListener('click', () => {
                status.textContent = describeMappingResult(s, addServiceMapping(s));
            });
            actions.appendChild(addBtn);
        }
    }
    container.appendChild(table);
}

async function fetchHydrusServices() {
    const status = document.getElementById('FetchHydrusServicesStatus');
    const button = document.getElementById('FetchHydrusServices');
    const creds = getFormClientCredentials();
    if (!creds.apiurl || !creds.apikey) {
        status.textContent = 'Set the API URL and API access key above first.';
        return;
    }
    button.disabled = true;
    status.textContent = 'Querying Hydrus...';
    try {
        const response = await hcRequest({
            url: creds.apiurl + '/get_services',
            headers: { 'Hydrus-Client-API-Access-Key': creds.apikey },
            timeout: 15000
        });
        if (response.timedOut) {
            status.textContent = 'Timed out while querying Hydrus.';
            return;
        }
        if (response.networkError) {
            status.textContent = 'Could not reach Hydrus (' + response.errorMessage + '). Check the API URL and that Hydrus is running.';
            return;
        }
        if (!response.ok) {
            status.textContent = 'Hydrus returned HTTP ' + response.status + (response.errorMessage ? ' (' + response.errorMessage + ')' : '') + '. Check the API URL/key and that the key has a permission that allows reading services (e.g. add tags or search files).';
            return;
        }
        if (!response.json) {
            status.textContent = 'Hydrus returned a response that is not valid JSON.';
            return;
        }
        const services = normalizeHydrusServices(response.json);
        if (services.length === 0) {
            status.textContent = 'Hydrus did not return any services.';
            return;
        }
        renderHydrusServices(services, status);
        status.textContent = 'Found ' + services.length + ' service(s).';
    } catch (error) {
        status.textContent = 'Error while reading services from Hydrus: ' + (error && error.message ? error.message : error);
    } finally {
        button.disabled = false;
    }
}

// ---------------------------------------------------------------------------
// "Request new API key" (/request_new_permissions), see hydrus-api-helpers.js
// ---------------------------------------------------------------------------

async function requestHydrusApiKey() {
    const status = document.getElementById('RequestHydrusApiKeyStatus');
    const button = document.getElementById('RequestHydrusApiKey');
    const creds = getFormClientCredentials();
    if (!creds.apiurl) {
        status.textContent = 'Set the API URL above first.';
        return;
    }
    button.disabled = true;
    status.textContent = 'Asking Hydrus for a new key (the "from api request" dialog must be open in Hydrus)...';
    try {
        const result = await hcRequestNewHydrusApiKey(creds.apiurl);
        if (!result.ok) {
            status.textContent = result.message;
            return;
        }
        const keyField = document.getElementById('APIKey');
        keyField.value = hcReplaceListEntry(keyField.value, creds.idx, result.accessKey);
        status.textContent = 'Got a new key from Hydrus and put it in the API access key field' +
            (creds.clientId ? ' (client "' + creds.clientId + '")' : '') +
            '. Now approve the request in the Hydrus dialog (check the permissions and apply), then click Save settings below.';
    } catch (error) {
        status.textContent = 'Error while requesting a new API key: ' + (error && error.message ? error.message : error);
    } finally {
        button.disabled = false;
    }
}

// ---------------------------------------------------------------------------
// "Fetch open pages" (/manage_pages/get_pages) for the default target page
// ---------------------------------------------------------------------------

function setDefaultPageName(name, status) {
    document.getElementById('DefaultPage').value = name;
    status.textContent = 'Default page set to "' + name + '". Save settings to keep it.';
}

function copyPageName(name, status) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(name).then(
            () => { status.textContent = 'Copied "' + name + '" to the clipboard.'; },
            () => { status.textContent = 'Could not access the clipboard.'; });
    } else {
        status.textContent = 'Could not access the clipboard.';
    }
}

function renderHydrusPages(pages, status) {
    const container = document.getElementById('HydrusPagesList');
    const datalist = document.getElementById('HydrusPageNames');
    container.replaceChildren();
    datalist.replaceChildren();
    for (const name of hcUniqueHydrusPageNames(pages)) {
        const option = document.createElement('option');
        option.value = name;
        datalist.appendChild(option);
    }
    container.style.display = 'block';
    const table = document.createElement('table');
    const header = table.insertRow();
    for (const h of ['Page name', 'Type', 'Location', '']) {
        const th = document.createElement('th');
        th.textContent = h;
        th.style.textAlign = 'left';
        header.appendChild(th);
    }
    for (const page of pages) {
        const row = table.insertRow();
        row.insertCell().textContent = page.name + (page.selected ? ' (in view)' : '');
        row.insertCell().textContent = page.typeLabel;
        row.insertCell().textContent = page.path.length ? page.path.join(' › ') : 'top level';
        const actions = row.insertCell();
        actions.style.whiteSpace = 'nowrap';
        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.textContent = 'Set as default';
        useBtn.addEventListener('click', () => setDefaultPageName(page.name, status));
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.textContent = 'Copy name';
        copyBtn.addEventListener('click', () => copyPageName(page.name, status));
        actions.append(useBtn, copyBtn);
    }
    container.appendChild(table);
}

async function fetchHydrusPages() {
    const status = document.getElementById('FetchHydrusPagesStatus');
    const button = document.getElementById('FetchHydrusPages');
    const creds = getFormClientCredentials();
    button.disabled = true;
    status.textContent = 'Querying Hydrus...';
    try {
        const result = await hcFetchHydrusPages(creds.apiurl, creds.apikey);
        if (!result.ok) {
            status.textContent = result.message;
            return;
        }
        if (result.targetable.length === 0) {
            document.getElementById('HydrusPagesList').style.display = 'none';
            status.textContent = 'No url downloader or watcher pages are open in Hydrus (' + result.pages.length + ' other page(s); gallery downloader pages cannot receive URLs). Type a name instead; Hydrus creates the page when content is first sent to it.';
            return;
        }
        renderHydrusPages(result.targetable, status);
        status.textContent = 'Found ' + result.targetable.length + ' url downloader / watcher page(s).';
    } catch (error) {
        status.textContent = 'Error while reading pages from Hydrus: ' + (error && error.message ? error.message : error);
    } finally {
        button.disabled = false;
    }
}

updateFreeSpaceText();
document.addEventListener('DOMContentLoaded', restore_options_from_config);
document.getElementById('RequestHydrusApiKey').addEventListener('click', requestHydrusApiKey);
document.getElementById('FetchHydrusPages').addEventListener('click', fetchHydrusPages);
document.getElementById('FetchHydrusServices').addEventListener('click', fetchHydrusServices);
document.getElementById('save').addEventListener('click', save_options);
document.getElementById('test').addEventListener('click', test_access);
document.getElementById('import').addEventListener('click', open_file_input);
document.getElementById('reset').addEventListener('click', reset_settings);
document.getElementById('export').addEventListener('click', export_options);
document.getElementById('file').addEventListener('change', import_options);

document.getElementById('menu-help-default').addEventListener("click", function() {
    hc_storage_get({
        RawJSONMenuConfig: DEFAULT_RAW_JSON_MENU_CONFIG
    }, function(conf) {
        if (conf.RawJSONMenuConfig) {
            document.getElementById('MenuConfig').value = DEFAULT_MENU_CONFIG;
        } else {
            document.getElementById('MenuConfig').value = json_to_simplified_config(DEFAULT_MENU_CONFIG);
        }
    });
});

test_access();
