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

var DEFAULT_BADGE_TITLE = "Hydrus Companion "+chrome.runtime.getManifest().version

var DEFAULT_API_URL = 'http://127.0.0.1:45869';
var DEFAULT_API_KEY = '';
var DEFAULT_CLIENT_IDS = '';
var DEFAULT_CURRENT_CLIENT = '';
var DEFAULT_COLOR_SCHEME = 'default';
var DEFAULT_AUTOCOOKIES = false;
var DEFAULT_AUTOCOOKIES_DAYS = 7;
var DEFAULT_RANDOM_THEME = '';
var DEFAULT_AUTOCOOKIES_DOMAINS = '';
var DEFAULT_AUTOCOOKIES_NOTIFY = true;
var DEFAULT_AUTOCOOKIES_KEEP_SESSION_COOKIES = true;
var DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS = false;
var DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT = true;
var DEFAULT_IQDB3_SEND_ORIGINAL_ALWAYS = false;
var DEFAULT_IQDB3_SEND_ORIGINAL_NO_RESULT = true;
var DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS = false;
var DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT = true;
var DEFAULT_SAUCENAO_SIMILARITY = "70";
var DEFAULT_IQDB3_SIMILARITY = "70";
var DEFAULT_IQDB_SIMILARITY = "70";
var DEFAULT_COMPACT_NOTIFICATIONS = false;
var DEFAULT_INLINE_LINK_LOOKUP = true;
var DEFAULT_EXTENSION_BADGE_COLOR = "#242424";
var DEFAULT_TAG_INPUT_SEPARATOR = ",";
var DEFAULT_NETWORK_TIMEOUT = 0;
var DEFAULT_LOOKUP_NETWORK_TIMEOUT = 0;
var DEFAULT_CONTAINER_TAB_SUPPORT = false;
var DEFAULT_ALWAYS_ADD_TAGS = "";
var DEFAULT_INLINE_LOOKUP_LIMIT = 50;
var DEFAULT_GALLERY_WARNING = true;
var DEFAULT_DEFAULT_PAGE = "";
var DEFAULT_INLINE_LINK_CONTEXT = false;
var DEFAULT_INLINE_LINK_OPACITY = 0.25;
var DEFAULT_RAW_JSON_MENU_CONFIG = false;
var DEFAULT_SMOL_POPUP = false;
var DEFAULT_ALLOW_OPACITY = false;
var DEFAULT_ALLOW_BORDERS = true;
var DEFAULT_LIMITED_INLINE_LINK_LOOKUP = false;
var DEFAULT_RED_BORDER_COLOR = "red";
var DEFAULT_GREEN_BORDER_COLOR = "green";
var DEFAULT_YELLOW_BORDER_COLOR = "yellow";
var DEFAULT_ALLOW_INLINE_TAGS = true;
var DEFAULT_RANDOMIZE_NOTIFICATION_TITLES = false;
var DEFAULT_INLINE_LOOKUP_URL_STRICT_MODE = false;
var DEFAULT_INLINE_LOOKUP_CSS_FOUND = '';
var DEFAULT_INLINE_LOOKUP_CSS_DELETED = '';
var DEFAULT_INLINE_LOOKUP_CSS_MIXED = '';
var DEFAULT_INLINE_LOOKUP_CSS_HIGHLIGHT = '';
var DEFAULT_AUTOCOOKIES_SHUTUP = false;
var DEFAULT_SAVE_VALUES_IN_SEQUENTIAL_TAGGER = true;
var DEFAULT_SNOW = false;
var DEFAULT_SAKURA = false;
var DEFAULT_SENT_URL_FEEDBACK = false;
var DEFAULT_API_CRED_AUTOFILL = true;
var DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT = false;
var DEFAULT_COOKIE_BLACKLIST = '';
var DEFAULT_COOKIE_WHITELIST = '';
var DEFAULT_PIXIV_WORK_DISCOVERY_QUEUE_ARTIST_BLACKLIST = '';
var DEFAULT_INLINE_LOOKUP_BLACKLIST = '^(https?:\\\/\\\/)?[^\/]*\\.[^\\\/\\?]+\\\/?$\r\n^(https?:\\\/\\\/)?[^\/]*\\.[^\\\/\\?]+\/posts[^\\\/]+$\r\n^(https?:\\\/\\\/)?[^\/]*\\.[^\\\/\\?]+\/[^\\&\\\/]+\\&s\\=list.*\r\n^(https?:\\\/\\\/)?[^\\\/\\.]*\\.?twitter.com\\\/?(([^\\\/]+\\\/?)(?<!status\\\/))+$';
var DEFAULT_INLINE_LOOKUP_PAGE_BLACKLIST = '';
var DEFAULT_INLINE_LOOKUP_PAGE_WHITELIST = '';
var DEFAULT_DISABLE_INLINE_LINKS_4CHAN = false;
var DEFAULT_DISABLE_INLINE_LINKS_KOHLCHAN = false;
var DEFAULT_DISABLE_INLINE_LINKS_8CHAN = false;
var DEFAULT_DISABLE_INLINE_LINKS_DISCORD = false;
var DEFAULT_DISABLE_INLINE_LINKS_SHAMIKOOO = false;
var DEFAULT_DISABLE_THEME_RANDOMIZATION = false;
var DEFAULT_INLINE_LOOKUP_URL_REPLACEMENTS = 'pixiv.net(/en)?/artworks/([0-9]+)\npixiv.net/member_illust.php?mode=medium&illust_id=$2\npixiv.net/artworks/([0-9]+)\npixiv.net/en/artworks/$1\ni-f.pximg.net\ni.pximg.net\ne621.net/posts/([0-9]+)\ne621.net/post/show/$1';
var DEFAULT_MENU_CONFIG = JSON.stringify(
    [{
            "id": "send_current_tab",
            "title": "Send this tab to Hydrus",
            "action": "send_current_tab",
            "contexts": ["tab", "popup"],
            "shortcuts": [1]
        },
        {
            "id": "send_all_tabs",
            "title": "Send all tabs to Hydrus",
            "action": "send_all_tabs",
            "contexts": ["popup"],
        },
        {
            "id": "send_selected_tabs",
            "title": "Send selected tabs to Hydrus",
            "action": "send_selected_tabs",
            "contexts": ["tab", "popup"],
        },
        {
            "id": "send_tabs_right",
            "title": "Send tabs to the right to Hydrus",
            "action": "send_tabs_right",
            "contexts": ["tab", "popup"]
        },
        {
            "id": "send_to_hydrus_generic",
            "title": "Send to Hydrus",
            "action": "send_to_hydrus",
            "contexts": ["image", "video", "audio", "link"]
        },
        {
            "id": "send_to_hydrus_selection",
            "title": "Send links from selection to Hydrus",
            "action": "send_to_hydrus",
            "contexts": ["selection"]
        },
        {
            "id": "send_to_hydrus_page",
            "title": "Send this page to Hydrus",
            "action": "send_to_hydrus",
            "contexts": ["page"]
        },
        {
            "id": "send_to_hydrus_hoverlink",
            "title": "Send to Hydrus (hovered link)",
            "action": "send_to_hydrus",
            "contexts": ["hoverlink"],
            "shortcuts": [2]
        },
        {
            "id": "saucenao_iqdb",
            "title": "SauceNao && IQDB lookup, then send to Hydrus page 'HC'",
            "action": "iqdb_saucenao",
            "contexts": ["image"],
            "lookup_mode": "saucenao_iqdb",
            "send_original": "on_fail",
            "saucenao_regex_filters": [".*pixiv.*", ".*gelbooru.*", ".*"],
            "iqdb_regex_filters": [".*gelbooru.*", ".*"],
            "target_page": "name",
            "target_page_name": "HC"
        },
        {
            "id": "saucenao_iqdb_hover",
            "title": "SauceNao && IQDB lookup, then send to Hydrus page 'HC' (hovered image)",
            "action": "iqdb_saucenao",
            "contexts": ["hoverimage"],
            "lookup_mode": "saucenao_iqdb",
            "send_original": "on_fail",
            "saucenao_regex_filters": [".*pixiv.*", ".*gelbooru.*", ".*"],
            "iqdb_regex_filters": [".*gelbooru.*", ".*"],
            "target_page": "name",
            "target_page_name": "HC",
            "shortcuts": [3]
        },
        {
            "id": "send_to_hydrus_tags",
            "title": "Ask for tags then send to Hydrus page 'HC'",
            "action": "send_to_hydrus",
            "contexts": ["image", "video", "audio", "link"],
            "target_page": "name",
            "target_page_name": "HC",
            "ask_tags": [
                ["my tags"]
            ]
        },
        {
            "id": "send_to_hydrus_meme",
            "title": "Send to Hydrus page 'HC', tag with meme",
            "action": "send_to_hydrus",
            "contexts": ["image", "video", "audio", "link"],
            "target_page": "name",
            "target_page_name": "HC",
            "tags": {
                "my tags": ["meme"]
            }
        },
        {
            "id": "saucenao_simple",
            "title": "SauceNao reverse image search",
            "action": "simple_lookup",
            "contexts": ["image"],
            "sites": ["saucenao"]
        },
        {
            "id": "yandex",
            "title": "Yandex reverse image search",
            "action": "simple_lookup",
            "contexts": ["image", "link", "selection"],
            "sites": ["yandex"],
            "target": "current_tab"
        },
        {
            "id": "yandex_iqdb_saucenao",
            "title": "Yandex + IQDB + SauceNao reverse image search",
            "action": "simple_lookup",
            "contexts": ["image", "link"],
            "sites": ["yandex", "iqdb", "saucenao"],
        },
        {
            "id": "tracedotmoe",
            "title": "trace.moe lookup",
            "action": "simple_lookup",
            "contexts": ["image"],
            "sites": ["tracedotmoe"],
        },
        {
            "id": "open_links",
            "title": "Open links in selection in new tabs",
            "action": "open_links",
            "contexts": ["selection"]
        },
        {
            "id": "current_site_cookies",
            "title": "Download cookies for this site",
            "action": "get_current_cookies",
            "contexts": ["popup"],
            "display_only": false
        },
        {
            "id": "current_site_cookies_send",
            "title": "Send cookies from this site to Hydrus",
            "action": "send_current_cookies",
            "contexts": ["popup"]
        }
    ], null, 2);

const SEND_TAB_CONTEXTS = ["tab", "hidden", "page", "popup"];
const COPY_LINKS_CONTEXTS = ["selection", "hidden"];
const OPEN_LINKS_CONTEXTS = ["selection", "hidden", "popup", "inline_link_multiple"];
const SEND_TO_HYDRUS_CONTEXTS = ['link', 'image', 'video', 'audio', 'hoverlink', 'hoverimage', 'inline_link', 'inline_link_multiple', 'page', 'selection'];
const SIMPLE_LOOKUP_CONTEXTS = ["link", "image", "video", "audio", "hoverlink", "hoverimage", "inline_link", "inline_link_multiple", "selection"];
const IQDB_SAUCENAO_CONTEXTS = ["link", "image", "hoverlink", "hoverimage", "inline_link", "inline_link_multiple","selection"];
const SWITCH_CLIENT_CONTEXTS = ["popup", "hidden"];
const CLOSE_KNOWN_TABS_CONTEXTS = ["popup", "hidden"];
const TOGGLE_INLINE_CONTEXTS = ["popup", "hidden", "page"];
const COOKIES_CONTEXTS = ["hidden","popup"];
const ALL_CONTEXTS = ["link","image","video","audio","hoverlink","hoverimage","inline_link","inline_link_multiple","page","tab","hidden","popup","selection"];
const CONTEXTMENU_CONTEXTS = ["link","image","video","audio","page","tab","selection"];

const action_to_contexts = {
    'open_links': OPEN_LINKS_CONTEXTS,
    'copy_links': COPY_LINKS_CONTEXTS,
    'send_to_hydrus': SEND_TO_HYDRUS_CONTEXTS,
    'simple_lookup': SIMPLE_LOOKUP_CONTEXTS,
    'iqdb': IQDB_SAUCENAO_CONTEXTS,
    'iqdb3d': IQDB_SAUCENAO_CONTEXTS,
    'saucenao': IQDB_SAUCENAO_CONTEXTS,
    'iqdb_saucenao': IQDB_SAUCENAO_CONTEXTS,
    'send_current_tab': SEND_TAB_CONTEXTS,
    'send_all_tabs': SEND_TAB_CONTEXTS,
    'send_tabs_left': SEND_TAB_CONTEXTS,
    'send_tabs_right': SEND_TAB_CONTEXTS,
    'send_selected_tabs': SEND_TAB_CONTEXTS,
    'send_tabs_url_filter': SEND_TAB_CONTEXTS,
    'switch_client': SWITCH_CLIENT_CONTEXTS,
    'close_known_tabs': CLOSE_KNOWN_TABS_CONTEXTS,
    'toggle_inline_link_lookup': TOGGLE_INLINE_CONTEXTS,
    'refresh_inline_link_lookup': TOGGLE_INLINE_CONTEXTS,
    'get_all_cookies': COOKIES_CONTEXTS,
    'get_current_cookies': COOKIES_CONTEXTS,
    'send_current_cookies': COOKIES_CONTEXTS,
    'send_autocookies': COOKIES_CONTEXTS,
    'separator': CONTEXTMENU_CONTEXTS,
    'trigger_shortcut': ALL_CONTEXTS,
    'none': ALL_CONTEXTS
};

function containsSelector(element, selector, text) {
    var elements = element.querySelectorAll(selector);
    return Array.from(elements).filter(function(element) {
        return RegExp(text).test(element.textContent);
    });
};

function elementFromStr(str) {
    let wrapper = document.createElement('div');
    wrapper.innerHTML= str;
    return wrapper.firstChild;
}

function getActualContexts(item) {
    return item['contexts'] === 'any' ? action_to_contexts[item['action']] : item['contexts'];
}

function replaceAll(str, search, replacement) {
    return str.replace(new RegExp(escapeRegExp(search), 'g'), replacement);
};

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function is_valid_url_for_lookup(url, strict) {
    if (url.trim().length == 0) return false;
    if (strict && url.trim().endsWith('#')) return false;
    var forbidden_prefixes = ['javascript:', 'data:', 'chrome-extension:', 'moz-extension:', 'about:', 'vivaldi:', 'chrome:', 'mailto:'];
    for (var i = 0; i < forbidden_prefixes.length; i++) {
        if (url.startsWith(forbidden_prefixes[i])) return false;
    }
    return true;
}

function fileStatusLookup(url, apiurl, apikey, timeout, callback_succ, callback_always) {
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("GET", apiurl + '/add_urls/get_url_files' + format_params({
        url: url
    }), true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);

    url_xhr.onload = (e) => {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
            if (url_xhr.status == 200) {
                var response = JSON.parse(url_xhr.responseText)["url_file_statuses"];
                callback_succ(response);
            }
            callback_always(url_xhr.status);
    }
    url_xhr.onerror = (e) => {
        callback_always(url_xhr.status);
    }
    url_xhr.timeout = timeout;
    url_xhr.ontimeout = (e) => {
        callback_always(url_xhr.status);
    }
    url_xhr.send();
}

function urlInfoLookup(url, apiurl, apikey, timeout, callback_succ, callback_always) {
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("GET", apiurl + '/add_urls/get_url_info' + format_params({
        url: url
    }), true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);

    url_xhr.onload = (e) => {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
            if (url_xhr.status == 200) {
                var response = JSON.parse(url_xhr.responseText);
                callback_succ(response);
            }
            callback_always(url_xhr.status);
    }
    url_xhr.onerror = (e) => {
        callback_always(url_xhr.status);
    }
    url_xhr.timeout = timeout;
    url_xhr.ontimeout = (e) => {
        callback_always(url_xhr.status);
    }
    url_xhr.send();
}

function setCurrentClient(curr_id, callback) {
    chrome.storage.local.get({
        DoNotSyncCurrentClient: DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT,
    }, function(local_items) {
        chrome.storage.local.set({
            CurrentClient: curr_id
        }, function() {
            if(local_items.DoNotSyncCurrentClient) {
                callback();
            } else {
                chrome.storage.sync.set({
                    CurrentClient: curr_id
                }, callback);
            }
        });
    });
}

function withCurrentClientCredentials(callback, action = {}) {
    chrome.storage.local.get({
        DoNotSyncCurrentClient: DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT,
        CurrentClient: DEFAULT_CURRENT_CLIENT
    }, function(local_items) {
        chrome.storage.sync.get({
            APIURL: DEFAULT_API_URL,
            APIKey: DEFAULT_API_KEY,
            ClientIDs: DEFAULT_CLIENT_IDS,
            CurrentClient: DEFAULT_CURRENT_CLIENT,
            NetworkTimeout: DEFAULT_NETWORK_TIMEOUT
        }, function(items) {
            var curr_client = items.CurrentClient;
            if(local_items.DoNotSyncCurrentClient) {
                curr_client = local_items.CurrentClient;
            }
            if (action.hasOwnProperty('client_id')) curr_client = action.client_id;
            var api_urls = items.APIURL.split(',');
            var api_keys = items.APIKey.split(',');
            var client_ids = items.ClientIDs.split(',');
            for (var i = 0; i < api_urls.length; i++) {
                api_urls[i] = api_urls[i].trim();
                while (api_urls[i].slice(-1) === "/") api_urls[i] = api_urls[i].slice(0, -1);
                api_keys[i] = api_keys[i].trim();
            }
            var res = {
                CurrentClient: curr_client
            };
            res.APIURL = api_urls[0];
            res.APIKey = api_keys[0];
            res.NetworkTimeout = items.NetworkTimeout;
            for (var i = 0; i < client_ids.length; i++) {
                if (client_ids[i] == curr_client) {
                    res.APIURL = api_urls[i];
                    res.APIKey = api_keys[i];
                }
            }
            callback(res);
        });
    });
}

function format_params(params) {
    return "?" + Object
        .keys(params)
        .map(function(key) {
            return key + "=" + encodeURIComponent(params[key])
        })
        .join("&")
}

function get_extension_prefix() {
    if (chrome.extension.getURL("/").startsWith("moz")) {
        return "moz-extension://";
    } else {
        return "chrome-extension://";
    }
}

function get_div_bkg_image(div) {
    var bg_url = div.style.backgroundImage;
    // ^ Either "" or url("...urlhere..")
    bg_url = /^url\((['"]?)(.*)\1\)$/.exec(bg_url);
    bg_url = bg_url ? bg_url[2] : ""; // If matched, retrieve url, otherwise ""
    return bg_url;
}

function isImageURL(str) {
    return /.*\.(jpg|png|jpeg|bmp|gif|flif|heif|heic|webp|djvu|tiff|tif)$/.test(str.toLowerCase());
}

function remove_arr_dupes(a) {
    var temp = {};
    for (var i = 0; i < a.length; i++) temp[a[i]] = true;
    return Object.keys(temp);
}

function arr_intersection(arr1, arr2) {
    var res = [];
    for (var i = 0; i < arr1.length; i++) {
        if (arr2.includes(arr1[i])) {
            res.push(arr1[i]);
        }
    }
    return res;
}

function get_random_id(disable) {
    if (disable) return '';
    return Math.random().toString(36);
}

function arr1_subset_of_arr2(arr1, arr2) {
    for (var i = 0; i < arr1.length; i++) {
        if (!arr2.includes(arr1[i])) return false;
    }
    return true;
}

function recreate_menus() {
    chrome.contextMenus.removeAll(function() {
        getMultiItemConfig(function(MenuConfigRaw) {
            var menuConfig = JSON.parse(MenuConfigRaw);
            for (var i = 0; i < menuConfig.length; i++) {
                if (isMenuDisabled(menuConfig[i]) || isMenuHidden(menuConfig[i])) continue;
                const is_separator = menuConfig[i]['action'] == 'separator';
                var intersection = arr_intersection(["page", "image", "link", "video", "audio", "selection"], menuConfig[i]['contexts']);
                if (menuConfig[i]['contexts'].includes('tab') && chrome.extension.getURL("/").startsWith("moz")) { //Tab context is not supported on chrome
                    intersection.push("tab");
                }
                let menuData = {
                    "contexts": intersection,
                    "id": menuConfig[i]['id']
                };
                if(is_separator) {
                    menuData["type"] = "separator";
                } else {
                    menuData["title"] = menuConfig[i]['title'];
                }
                if(menuConfig[i].hasOwnProperty("parent_id")) {
                    menuData["parentId"] = menuConfig[i]['parent_id'];
                }
                if (intersection.length > 0) {
                    chrome.contextMenus.create(menuData);
                }
            }
        })
    });
}

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customAlert(text) {
    //Disabling this for now as it is also broken on some chromium-based browsers like vivaldi
    /*
    if (!get_extension_prefix().startsWith("moz")) {
        chrome.extension.getBackgroundPage().alert(text);
        return;
    }*/
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "alert",
            'text': text
        }, function(response) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
        })
    });
};

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customPrompt(text, defaultText, callback) {
    //Disabling this for now as it is also broken on some chromium-based browsers like vivaldi
    /*if (!get_extension_prefix().startsWith("moz")) {
        callback(chrome.extension.getBackgroundPage().prompt(text, defaultText));
        return;
    }*/
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "prompt",
            'text': text,
            'defaultText': defaultText
        }, function(response) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
            callback(response.result);
        })
    });
};

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customConfirm(text, callback) {
    //Disabling this for now as it is also broken on some chromium-based browsers like vivaldi
    /*if (!get_extension_prefix().startsWith("moz")) {
        callback(chrome.extension.getBackgroundPage().confirm(text));
        return;
    }*/
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "confirm",
            'text': text
        }, function(response) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
            callback(response.result);
        })
    });
};

function isMenuDisabled(menuItem) {
    if (menuItem.hasOwnProperty("enabled") && !menuItem.enabled) return true;
    return false;
}

function isMenuHidden(menuItem) {
    if (menuItem.hasOwnProperty("visible") && !menuItem.visible) return true;
    return false;
}

//To work around 8192 byte quote per storage item (fuck you google)
function getMultiItemConfig(callback, configName = 'MenuConfig') {
    chrome.storage.sync.get({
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
    }, function(items) {
        let cfg = '';
        for (let i = 0; i <= 9; i++) {
            cfg += items[`${configName}${i}`];
        }
        if (cfg == '*INVALID*') {
            cfg = configName === 'MenuConfig' ? DEFAULT_MENU_CONFIG : '';
        }
        callback(cfg);
    });
}

function getFreeItemSpace(callback) {
    if (get_extension_prefix().startsWith("moz")) {
        browser.storage.sync.get(function(items) {
            callback(JSON.stringify(items).length);
        });
    } else chrome.storage.sync.getBytesInUse(null, bytesInUse => callback(bytesInUse));
}

function lengthInUtf8Bytes(str) {
    return (new TextEncoder('utf-8').encode(str)).length;
}

function setMultiItemConfig(objectToStore, callback, configName = 'MenuConfig') {
    var i = 0,
        storageObj = {},
        maxValueBytes, index, segment, counter;

    var maxBytesPerItem = 8192 - 16;
    if (!get_extension_prefix().startsWith("moz")) maxBytesPerItem = chrome.storage.sync.QUOTA_BYTES_PER_ITEM - 16;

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

    chrome.storage.sync.set({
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
        chrome.storage.sync.set(storageObj, function() {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
            callback();
        });
    });
    return true;
}

function isStringArray(obj) {
    if (Array.isArray(obj)) {
        for (var i = 0; i < obj.length; i++) {
            if (typeof obj[i] != 'string') return false;
        }
    } else return false;
    return true;
}

function isPixivWorkDiscoveryQueue(url) {
    const assumedDiscoveryQueueUrl = new URL(url);

    return assumedDiscoveryQueueUrl.host === 'www.pixiv.net' &&
        assumedDiscoveryQueueUrl.pathname === '/discovery';
}

function ready(callbackFunc) {
    if (document.readyState !== 'loading') {
        callbackFunc();
    } else {
        document.addEventListener('DOMContentLoaded', callbackFunc);
    }
}
