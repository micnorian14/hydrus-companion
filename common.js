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
var DEFAULT_IQDB_FAIL_ALERT = true;
var DEFAULT_IQDB_SUCCESS_ALERT = true;
var DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS = false;
var DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT = true;
var DEFAULT_IQDB3_FAIL_ALERT = true;
var DEFAULT_IQDB3_SUCCESS_ALERT = true;
var DEFAULT_IQDB3_SEND_ORIGINAL_ALWAYS = false;
var DEFAULT_IQDB3_SEND_ORIGINAL_NO_RESULT = true;
var DEFAULT_SAUCENAO_FAIL_ALERT = true;
var DEFAULT_SAUCENAO_SUCCESS_ALERT = true;
var DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS = false;
var DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT = true;
var DEFAULT_SAUCENAO_SIMILARITY = "70";
var DEFAULT_IQDB3_SIMILARITY = "70";
var DEFAULT_IQDB_SIMILARITY = "70";
var DEFAULT_MENU_CONFIG = `[send_link]
contexts = ["link"]
title = "Send link to Hydrus"

[send_file]
contexts = ["image", "video", "audio"]
title = "Send file to Hydrus"

[saucenao]
"SauceNao lookup then send to Hydrus"
[iqdb]
contexts = ["image"]
"IQDB lookup then send to Hydrus"
[saucenao_iqdb]
contexts = ["image"]
"IQDB && SauceNao lookup then send to Hydrus"
[iqdb3d]
contexts = ["image"]
"IQDB (3D) lookup then send to Hydrus"
[send_links_in_selection]
contexts = ["selection"]
"Send links in selection to Hydrus"
[send_page]
contexts = ["page"]
title = "Send this page to Hydrus"
[open_links]
contexts = ["selection"]
title = "Open links in selection on new tabs"
[saucenao_simple]
contexts = ["image"]
title = "SauceNao lookup"
[yandex_simple]
contexts = ["image"]
title = "Yandex reverse image search"`;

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

function download_url(url_to_dl) {
    chrome.storage.sync.get({
        APIURL: DEFAULT_API_URL,
        APIKey: DEFAULT_API_KEY
    }, function(items) {
        var url_xhr = new XMLHttpRequest();
        url_xhr.open("POST", items.APIURL + '/add_urls/add_url', true);
        url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", items.APIKey);
        url_xhr.setRequestHeader("Content-Type", "application/json");
        console.log(url_to_dl);
        url_xhr.onreadystatechange = function() {
            if (url_xhr.readyState == 4) {
                if (url_xhr.status == 500) {
                    chrome.notifications.create('urlerror', {
                        type: 'basic',
                        iconUrl: 'icon200.png',
                        title: 'Error while adding URL',
                        message: 'Internal server error (500), URL was: ' + url_to_dl
                    });
                } else if (url_xhr.status == 401) {
                    chrome.notifications.create('urlerror', {
                        type: 'basic',
                        iconUrl: 'icon200.png',
                        title: 'Error while adding URL',
                        message: 'Missing or insufficient access (401), URL was: ' + url_to_dl
                    });
                } else if (url_xhr.status == 403) {
                    chrome.notifications.create('urlerror', {
                        type: 'basic',
                        iconUrl: 'icon200.png',
                        title: 'Error while adding URL',
                        message: 'Missing or insufficient access (403), URL was: ' + url_to_dl
                    });
                } else if (url_xhr.status != 200) {
                    chrome.notifications.create('urlerror', {
                        type: 'basic',
                        iconUrl: 'icon200.png',
                        title: 'Error while adding URL',
                        message: 'Unknown error (maybe Hydrus is not running?), URL was: ' + url_to_dl
                    });
                }
            }
        }
        url_xhr.send(JSON.stringify({
            url: url_to_dl
        }));
    });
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

function recreate_menus() {
    //TODO
    /*
     chrome.contextMenus.removeAll(function() {
        chrome.contextMenus.create({
            "title": "Send link to Hydrus",
            "contexts": ["link"],
            "id": "sendLink"
        });
        chrome.contextMenus.create({
            "title": "Send file to Hydrus",
            "contexts": ["image", "video", "audio"],
            "id": "sendFile"
        });
        chrome.contextMenus.create({
            "title": "SauceNao lookup then send to Hydrus",
            "contexts": ["image"],
            "id": "sendFileSauceNao"
        });
        chrome.contextMenus.create({
            "title": "IQDB lookup then send to Hydrus",
            "contexts": ["image"],
            "id": "sendFileIQDB"
        });
        chrome.contextMenus.create({
            "title": "IQDB && SauceNao lookup then send to Hydrus",
            "contexts": ["image"],
            "id": "sendFileIQDBSauceNao"
        });
        chrome.contextMenus.create({
            "title": "IQDB (3D) lookup then send to Hydrus",
            "contexts": ["image"],
            "id": "sendFileIQDB3"
        });
        chrome.contextMenus.create({
            "title": "Send links in selection to Hydrus",
            "contexts": ["selection"],
            "id": "sendSelection"
        });
        chrome.contextMenus.create({
            "title": "Send this page to Hydrus",
            "contexts": ["page"],
            "id": "sendPage"
        });
        if (chrome.extension.getURL("/").startsWith("moz")) {
            browser.contextMenus.create({
                "title": "Send this tab to Hydrus",
                "contexts": ["tab"],
                "id": "FFsendTab"
            });
            browser.contextMenus.create({
                "title": "Send selected tabs to Hydrus",
                "contexts": ["tab"],
                "id": "FFsendSelected"
            });
        };
    });*/
}

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customAlert(text, callback) {
    //TODO
}

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customPrompt(text, callback) {
    //TODO
}

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customConfirm(text, callback) {
    //TODO
}