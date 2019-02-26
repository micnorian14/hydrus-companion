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

function api_console_test() {
    console.log('Hello API World!');
}

function save_options() {
    var APIURL = document.getElementById('APIURL').value;
    while (APIURL.slice(-1) === "/") APIURL = APIURL.slice(0, -1);
    chrome.storage.sync.set({
        APIKey: document.getElementById('APIKey').value,
        APIURL: APIURL,
        IQDBFailAlert: document.getElementById('IQDBFailAlert').checked,
        IQDBSuccessAlert: document.getElementById('IQDBSuccessAlert').checked,
        IQDBSendOriginalAlways: document.getElementById('IQDBSendOriginalAlways').checked,
        IQDBSendOriginalNoResult: document.getElementById('IQDBSendOriginalNoResult').checked,
        IQDBSimilarity: document.getElementById('IQDBSimilarity').value,
        IQDB3FailAlert: document.getElementById('IQDB3FailAlert').checked,
        IQDB3SuccessAlert: document.getElementById('IQDB3SuccessAlert').checked,
        IQDB3SendOriginalAlways: document.getElementById('IQDB3SendOriginalAlways').checked,
        IQDB3SendOriginalNoResult: document.getElementById('IQDB3SendOriginalNoResult').checked,
        IQDB3Similarity: document.getElementById('IQDB3Similarity').value,
        SauceNaoFailAlert: document.getElementById('SauceNaoFailAlert').checked,
        SauceNaoSuccessAlert: document.getElementById('SauceNaoSuccessAlert').checked,
        SauceNaoSendOriginalAlways: document.getElementById('SauceNaoSendOriginalAlways').checked,
        SauceNaoSendOriginalNoResult: document.getElementById('SauceNaoSendOriginalNoResult').checked,
        SauceNaoSimilarity: document.getElementById('SauceNaoSimilarity').value,
        MenuConfigRaw: document.getElementById('MenuConfig').value# TODO validate before saving
    }, function() {
        var status = document.getElementById('status');
        status.textContent = 'Options saved!';
        setTimeout(function() {
            status.textContent = '';
        }, 1250);
    });
}

function restore_options() {
    chrome.storage.sync.get({
        APIKey: DEFAULT_API_KEY,
        APIURL: DEFAULT_API_URL,
        IQDBFailAlert: DEFAULT_IQDB_FAIL_ALERT,
        IQDBSuccessAlert: DEFAULT_IQDB_SUCCESS_ALERT,
        IQDBSendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
        IQDBSendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
        IQDBSimilarity: DEFAULT_IQDB_SIMILARITY,
        IQDB3FailAlert: DEFAULT_IQDB3_FAIL_ALERT,
        IQDB3SuccessAlert: DEFAULT_IQDB3_SUCCESS_ALERT,
        IQDB3SendOriginalAlways: DEFAULT_IQDB3_SEND_ORIGINAL_ALWAYS,
        IQDB3SendOriginalNoResult: DEFAULT_IQDB3_SEND_ORIGINAL_NO_RESULT,
        IQDB3Similarity: DEFAULT_IQDB3_SIMILARITY,
        SauceNaoFailAlert: DEFAULT_SAUCENAO_FAIL_ALERT,
        SauceNaoSuccessAlert: DEFAULT_SAUCENAO_SUCCESS_ALERT,
        SauceNaoSendOriginalAlways: DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS,
        SauceNaoSendOriginalNoResult: DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT,
        SauceNaoSimilarity: DEFAULT_SAUCENAO_SIMILARITY,
        MenuConfigRaw: DEFAULT_MENU_CONFIG
    }, function(items) {
        document.getElementById('APIKey').value = items.APIKey;
        document.getElementById('APIURL').value = items.APIURL;
        document.getElementById('IQDBFailAlert').checked = items.IQDBFailAlert;
        document.getElementById('IQDBSuccessAlert').checked = items.IQDBSuccessAlert;
        document.getElementById('IQDBSendOriginalAlways').checked = items.IQDBSendOriginalAlways;
        document.getElementById('IQDBSendOriginalNoResult').checked = items.IQDBSendOriginalNoResult;
        document.getElementById('IQDBSimilarity').value = items.IQDBSimilarity;
        document.getElementById('IQDB3FailAlert').checked = items.IQDB3FailAlert;
        document.getElementById('IQDB3SuccessAlert').checked = items.IQDB3SuccessAlert;
        document.getElementById('IQDB3SendOriginalAlways').checked = items.IQDB3SendOriginalAlways;
        document.getElementById('IQDB3SendOriginalNoResult').checked = items.IQDB3SendOriginalNoResult;
        document.getElementById('IQDB3Similarity').value = items.IQDB3Similarity;
        document.getElementById('SauceNaoFailAlert').checked = items.SauceNaoFailAlert;
        document.getElementById('SauceNaoSuccessAlert').checked = items.SauceNaoSuccessAlert;
        document.getElementById('SauceNaoSendOriginalAlways').checked = items.SauceNaoSendOriginalAlways;
        document.getElementById('SauceNaoSendOriginalNoResult').checked = items.SauceNaoSendOriginalNoResult;
        document.getElementById('SauceNaoSimilarity').value = items.SauceNaoSimilarity;
        document.getElementById('MenuConfig').value = items.MenuConfigRaw;
    });
}

function recreate_menus() {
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
    });
}

function test_access() {
    chrome.storage.sync.get({
        APIURL: DEFAULT_API_URL,
        APIKey: DEFAULT_API_KEY
    }, function(items) {
        var apiver = document.getElementById('apiver');
        var apistatus = document.getElementById('apistatus');

        var api_ver_xhr = new XMLHttpRequest();
        try {
            api_ver_xhr.open("GET", items.APIURL + '/api_version', true);
            api_ver_xhr.onreadystatechange = function() {
                if (api_ver_xhr.readyState == 4) {
                    if (api_ver_xhr.status == 200) {
                        apiver.textContent = 'API version: ' + JSON.parse(api_ver_xhr.responseText)["version"];
                    } else {
                        apiver.textContent = 'Something went wrong while querying API version, check your API URL and that Hydrus is running!';
                    }
                }
            };
            api_ver_xhr.send();
        } catch (error) {
            apiver.textContent = 'Error while querying API version: ' + error;
        }

        var api_key_xhr = new XMLHttpRequest();
        try {
            api_key_xhr.open("GET", items.APIURL + '/verify_access_key', true);
            api_key_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", items.APIKey);
            api_key_xhr.onreadystatechange = function() {
                if (api_key_xhr.readyState == 4) {
                    if (api_key_xhr.status == 200) {
                        apistatus.textContent = JSON.parse(api_key_xhr.responseText)['human_description'];
                    } else {
                        apistatus.textContent = 'Something went wrong while querying API permissions, check your settings and that Hydrus is running!';
                    }
                }
            };
            api_key_xhr.send();
        } catch (error) {
            apistatus.textContent = 'Error while querying API permissions: ' + error;
        }
    });
}

document.addEventListener('DOMContentLoaded', restore_options);
document.getElementById('save').addEventListener('click', save_options);
document.getElementById('test').addEventListener('click', test_access);

$('#menu-help-expander').click(function() {
    $('#menu-help-content').slideToggle();
});

test_access();