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
    var APIKey = document.getElementById('APIKey').value;
    var cryzedAPI = document.getElementById('cryzedAPI').checked;
    var APIURL = document.getElementById('APIURL').value;
    while (APIURL.slice(-1) === "/") APIURL = APIURL.slice(0, -1);
    chrome.storage.sync.set({
        APIKey: APIKey,
        APIURL: APIURL,
        cryzedAPI: cryzedAPI,
        IQDBFailAlert: document.getElementById('IQDBFailAlert').checked,
        IQDBSuccessAlert: document.getElementById('IQDBSuccessAlert').checked,
        IQDBRegexFilter1: document.getElementById('IQDBRegexFilter1').value,
        IQDBRegexFilter2: document.getElementById('IQDBRegexFilter2').value,
        IQDBRegexFilter3: document.getElementById('IQDBRegexFilter3').value,
        IQDBSendOriginalAlways: document.getElementById('IQDBSendOriginalAlways').checked,
        IQDBSendOriginalNoResult: document.getElementById('IQDBSendOriginalNoResult').checked,
        IQDBSimilarity: document.getElementById('IQDBSimilarity').value,
        IQDB3FailAlert: document.getElementById('IQDB3FailAlert').checked,
        IQDB3SuccessAlert: document.getElementById('IQDB3SuccessAlert').checked,
        IQDB3RegexFilter1: document.getElementById('IQDB3RegexFilter1').value,
        IQDB3RegexFilter2: document.getElementById('IQDB3RegexFilter2').value,
        IQDB3RegexFilter3: document.getElementById('IQDB3RegexFilter3').value,
        IQDB3SendOriginalAlways: document.getElementById('IQDB3SendOriginalAlways').checked,
        IQDB3SendOriginalNoResult: document.getElementById('IQDB3SendOriginalNoResult').checked,
        IQDB3Similarity: document.getElementById('IQDB3Similarity').value,
        SauceNaoFailAlert: document.getElementById('SauceNaoFailAlert').checked,
        SauceNaoSuccessAlert: document.getElementById('SauceNaoSuccessAlert').checked,
        SauceNaoRegexFilter1: document.getElementById('SauceNaoRegexFilter1').value,
        SauceNaoRegexFilter2: document.getElementById('SauceNaoRegexFilter2').value,
        SauceNaoRegexFilter3: document.getElementById('SauceNaoRegexFilter3').value,
        SauceNaoSendOriginalAlways: document.getElementById('SauceNaoSendOriginalAlways').checked,
        SauceNaoSendOriginalNoResult: document.getElementById('SauceNaoSendOriginalNoResult').checked,
        SauceNaoSimilarity: document.getElementById('SauceNaoSimilarity').value,
        HoverClickNotification: document.getElementById('HoverClickNotification').checked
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
        cryzedAPI: DEFAULT_CRYZED_API,
        APIURL: DEFAULT_API_URL,
        IQDBFailAlert: DEFAULT_IQDB_FAIL_ALERT,
        IQDBSuccessAlert: DEFAULT_IQDB_SUCCESS_ALERT,
        IQDBRegexFilter1: DEFAULT_IQDB_REGEX,
        IQDBRegexFilter2: DEFAULT_IQDB_REGEX,
        IQDBRegexFilter3: DEFAULT_IQDB_REGEX,
        IQDBSendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
        IQDBSendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
        IQDBSimilarity: DEFAULT_IQDB_SIMILARITY,
        IQDB3FailAlert: DEFAULT_IQDB3_FAIL_ALERT,
        IQDB3SuccessAlert: DEFAULT_IQDB3_SUCCESS_ALERT,
        IQDB3RegexFilter1: DEFAULT_IQDB3_REGEX,
        IQDB3RegexFilter2: DEFAULT_IQDB3_REGEX,
        IQDB3RegexFilter3: DEFAULT_IQDB3_REGEX,
        IQDB3SendOriginalAlways: DEFAULT_IQDB3_SEND_ORIGINAL_ALWAYS,
        IQDB3SendOriginalNoResult: DEFAULT_IQDB3_SEND_ORIGINAL_NO_RESULT,
        IQDB3Similarity: DEFAULT_IQDB3_SIMILARITY,
        SauceNaoFailAlert: DEFAULT_SAUCENAO_FAIL_ALERT,
        SauceNaoSuccessAlert: DEFAULT_SAUCENAO_SUCCESS_ALERT,
        SauceNaoRegexFilter1: DEFAULT_SAUCENAO_REGEX,
        SauceNaoRegexFilter2: DEFAULT_SAUCENAO_REGEX,
        SauceNaoRegexFilter3: DEFAULT_SAUCENAO_REGEX,
        SauceNaoSendOriginalAlways: DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS,
        SauceNaoSendOriginalNoResult: DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT,
        SauceNaoSimilarity: DEFAULT_SAUCENAO_SIMILARITY,
        HoverClickNotification: DEFAULT_HOVER_CLICK_NOTIFICATION
    }, function(items) {
        document.getElementById('APIKey').value = items.APIKey;
        document.getElementById('APIURL').value = items.APIURL;
        document.getElementById('cryzedAPI').checked = items.cryzedAPI;
        document.getElementById('IQDBFailAlert').checked = items.IQDBFailAlert;
        document.getElementById('IQDBSuccessAlert').checked = items.IQDBSuccessAlert;
        document.getElementById('IQDBSendOriginalAlways').checked = items.IQDBSendOriginalAlways;
        document.getElementById('IQDBSendOriginalNoResult').checked = items.IQDBSendOriginalNoResult;
        document.getElementById('IQDBRegexFilter1').value = items.IQDBRegexFilter1;
        document.getElementById('IQDBRegexFilter2').value = items.IQDBRegexFilter2;
        document.getElementById('IQDBRegexFilter3').value = items.IQDBRegexFilter3;
        document.getElementById('IQDBSimilarity').value = items.IQDBSimilarity;
        document.getElementById('IQDB3FailAlert').checked = items.IQDB3FailAlert;
        document.getElementById('IQDB3SuccessAlert').checked = items.IQDB3SuccessAlert;
        document.getElementById('IQDB3SendOriginalAlways').checked = items.IQDB3SendOriginalAlways;
        document.getElementById('IQDB3SendOriginalNoResult').checked = items.IQDB3SendOriginalNoResult;
        document.getElementById('IQDB3RegexFilter1').value = items.IQDB3RegexFilter1;
        document.getElementById('IQDB3RegexFilter2').value = items.IQDB3RegexFilter2;
        document.getElementById('IQDB3RegexFilter3').value = items.IQDB3RegexFilter3;
        document.getElementById('IQDB3Similarity').value = items.IQDB3Similarity;
        document.getElementById('SauceNaoFailAlert').checked = items.SauceNaoFailAlert;
        document.getElementById('SauceNaoSuccessAlert').checked = items.SauceNaoSuccessAlert;
        document.getElementById('SauceNaoSendOriginalAlways').checked = items.SauceNaoSendOriginalAlways;
        document.getElementById('SauceNaoSendOriginalNoResult').checked = items.SauceNaoSendOriginalNoResult;
        document.getElementById('SauceNaoRegexFilter1').value = items.SauceNaoRegexFilter1;
        document.getElementById('SauceNaoRegexFilter2').value = items.SauceNaoRegexFilter2;
        document.getElementById('SauceNaoRegexFilter3').value = items.SauceNaoRegexFilter3;
        document.getElementById('SauceNaoSimilarity').value = items.SauceNaoSimilarity;
        document.getElementById('HoverClickNotification').checked = items.HoverClickNotification;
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

test_access();