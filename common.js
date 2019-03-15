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

var DEFAULT_API_URL = 'http://127.0.0.1:45869';
var DEFAULT_API_KEY = '';
var DEFAULT_CLIENT_IDS = '';
var DEFAULT_CURRENT_CLIENT = '';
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
var DEFAULT_INLINE_LINK_LOOKUP = false;
var DEFAULT_MENU_CONFIG = JSON.stringify(
    [{
            "id": "open_links HIDDEN",
            "title": "open links HIDDEN",
            "action": "open_links",
            "contexts": ["hidden"],
            "shortcuts": [1, 5],
            "delay": 0
        },
        {
            "id": "open_links NO DELAY",
            "title": "open links NO DELAY",
            "action": "open_links",
            "contexts": ["popup", "selection"],
            "shortcuts": [1]
        },
        {
            "id": "open_links DELAY",
            "title": "open links DELAY",
            "action": "open_links",
            "contexts": ["selection"],
            "delay": 5
        }
    ], null, 2);
var MEME = "You guys know that there are people who actually use hydrus for searching their files instead of just downloading every trash they can find? So since people exist who want to actually use hydrus, it's way more useful to have or-search instead of a shitty API that only retards would benefit from (that's not true but or-search is easier to implement and IT IS USEFUL.. especially if you use your own tagging style instead of the bs ptr tagging system which is just stupid imo) - end of discussion.";

function withCurrentClientCredentials(callback, action = {}) {
    chrome.storage.sync.get({
        APIURL: DEFAULT_API_URL,
        APIKey: DEFAULT_API_KEY,
        ClientIDs: DEFAULT_CLIENT_IDS,
        CurrentClient: DEFAULT_CURRENT_CLIENT
    }, function(items) {
        var curr_client = items.CurrentClient;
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
        for (var i = 0; i < client_ids.length; i++) {
            if (client_ids[i] == curr_client) {
                res.APIURL = api_urls[i];
                res.APIKey = api_keys[i];
            }
        }
        callback(res);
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
    var bg_url = div.css('background-image');
    // ^ Either "none" or url("...urlhere..")
    bg_url = /^url\((['"]?)(.*)\1\)$/.exec(bg_url);
    bg_url = bg_url ? bg_url[2] : ""; // If matched, retrieve url, otherwise ""
    return bg_url;
}

function isImageURL(str) {
    return /.*\.(jpg|png|jpeg|bmp|gif|flif|heif|heic|webp|djvu|tiff|tif)$/.test(str.toLowerCase());
}

function resolve_redirect_and_download_url(url_to_dl) {
    var req = new XMLHttpRequest();
    req.onreadystatechange = function() {
        if (req.readyState === 4) {
            download_url(req.responseURL);
        }
    }
    req.open('GET', url_to_dl, true);
    req.send();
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
        getMenuConfig(function(MenuConfigRaw) {
            var menuConfig = JSON.parse(MenuConfigRaw);
            for (var i = 0; i < menuConfig.length; i++) {
                var intersection = arr_intersection(["page", "image", "link", "video", "audio", "selection"], menuConfig[i]['contexts']);
                if (menuConfig[i]['contexts'].includes('tab') && chrome.extension.getURL("/").startsWith("moz")) { //Tab context is not supported on chrome
                    intersection.push("tab");
                }
                if (intersection.length > 0) {
                    chrome.contextMenus.create({
                        "title": menuConfig[i]['title'],
                        "contexts": intersection,
                        "id": menuConfig[i]['id']
                    });
                }
            }
        })
    });
}

function unquote_comma(str) {
    var is_quoted = false;
    var res = '';
    for (var i = 0; i < str.length; i++) {
        if (is_quoted) {
            res = res + str[i];
            is_quoted = false;
        } else {
            if (str[i] == '\\') {
                is_quoted = true;
            } else res = res + str[i];
        }
    }
    return res;
}

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customAlert(text) {
    var respReceived = false;
    var result = false;
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "alert",
            'text': text
        }, function(response) {
            respReceived = true;
            result = response.result;
        })
    });
    while (!respReceived) {}
    return result;
};

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customPrompt(text, defaultText) {
    var respReceived = false;
    var result = '';
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "prompt",
            'text': text,
            'defaultText': defaultText
        }, function(response) {
            respReceived = true;
            result = response.result;
        })
    });
    while (!respReceived) {}
    return result;
};

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customConfirm(text) {
    var respReceived = false;
    var result = false;
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "confirm",
            'text': text
        }, function(response) {
            respReceived = true;
            result = response.result;
        })
    });
    while (!respReceived) {}
    return result;
};

//To work around 8192 byte quote per storage item (fuck you google)
function getMenuConfig(callback) {
    chrome.storage.sync.get({
        MenuConfig0: DEFAULT_MENU_CONFIG,
        MenuConfig1: '',
        MenuConfig2: '',
        MenuConfig3: '',
        MenuConfig4: '',
        MenuConfig5: '',
        MenuConfig6: '',
        MenuConfig7: '',
        MenuConfig8: '',
        MenuConfig9: ''
    }, function(items) {
        var cfg = items.MenuConfig0 + items.MenuConfig1 + items.MenuConfig2 + items.MenuConfig3 + items.MenuConfig4 + items.MenuConfig5 + items.MenuConfig6 + items.MenuConfig7 + items.MenuConfig8 + items.MenuConfig9;
        callback(cfg);
    });
}

//To work around 8192 byte quote per storage item (fuck you google)
function setMenuConfig(text) {
    var chunks = [];
    for (var i = 8190; i < text.length; i += 8190) {
        chunks.push(text.slice(i - 8190, i));
    }
    chunks.push(text.slice(text.length - (8190 - text.length % 4)));
    if (chunks.length > 10) {
        return false;
    } else {
        while (chunks.length < 10) chunks.push('');
        chrome.storage.sync.set({
            MenuConfig0: chunks[0],
            MenuConfig1: chunks[1],
            MenuConfig2: chunks[2],
            MenuConfig3: chunks[3],
            MenuConfig4: chunks[4],
            MenuConfig5: chunks[5],
            MenuConfig6: chunks[6],
            MenuConfig7: chunks[7],
            MenuConfig8: chunks[8],
            MenuConfig9: chunks[9]
        }, function() {});
    }
    return true;
}

function isStringArray(obj) {
    if (Array.isArray(obj)) {
        for (var i = 0; i < obj.length; i++) {
            if (typeof obj[i] !== 'string') return false;
        }
    } else return false;
    return true;
}