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

document.getElementById('downloadTabBtn').addEventListener('click', function() {
    chrome.runtime.sendMessage({
        what: "downloadCurrTab",
        close: false
    });
    window.close();
});

document.getElementById('downloadTabBtn').addEventListener('auxclick', function(ev) {
    if (ev.button == 1) {
        ev.preventDefault();
        chrome.runtime.sendMessage({
            what: "downloadCurrTab",
            close: true
        });
        window.close();
    }
});

document.getElementById('downloadAllTabsBtn').addEventListener('click', function() {
    chrome.runtime.sendMessage({
        what: "downloadAllTabs",
        close: false
    });
    window.close();
});

document.getElementById('downloadAllTabsBtn').addEventListener('auxclick', function(ev) {
    if (ev.button == 1) {
        ev.preventDefault();
        chrome.runtime.sendMessage({
            what: "downloadAllTabs",
            close: true
        });
        window.close();
    }
});

document.getElementById('downloadAllTabsRightBtn').addEventListener('click', function() {
    chrome.runtime.sendMessage({
        what: "downloadAllTabsRight",
        close: false
    });
    window.close();
});

document.getElementById('downloadAllTabsRightBtn').addEventListener('auxclick', function(ev) {
    if (ev.button == 1) {
        ev.preventDefault();
        chrome.runtime.sendMessage({
            what: "downloadAllTabsRight",
            close: true
        });
        window.close();
    }
});

document.getElementById('downloadAllTabsLeftBtn').addEventListener('click', function() {
    chrome.runtime.sendMessage({
        what: "downloadAllTabsLeft",
        close: false
    });
    window.close();
});

document.getElementById('downloadAllTabsLeftBtn').addEventListener('auxclick', function(ev) {
    if (ev.button == 1) {
        ev.preventDefault();
        chrome.runtime.sendMessage({
            what: "downloadAllTabsLeft",
            close: true
        });
        window.close();
    }
});

function updateCurrTabInfo(tabs) {
    var tab = tabs[0];
    var tabtype = document.getElementById("tabtype");
    var match = document.getElementById("match");
    chrome.storage.sync.get({
        APIURL: DEFAULT_API_URL,
        APIKey: DEFAULT_API_KEY
    }, function(items) {
        var url_xhr = new XMLHttpRequest();
        url_xhr.open("GET", items.APIURL + '/add_urls/get_url_info' + format_params({
            url: tab.url
        }), true);
        url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", items.APIKey);
        url_xhr.onreadystatechange = function() {
            if (url_xhr.readyState == 4) {
                if (url_xhr.status == 200) {
                    resp = JSON.parse(url_xhr.responseText);
                    match.textContent = "Matches: " + resp["match_name"];
                    tabtype.textContent = "URL type: " + resp["url_type_string"];
                }
            }
        };
        url_xhr.send();
    });
}

chrome.tabs.query({
    active: true,
    currentWindow: true
}, updateCurrTabInfo);