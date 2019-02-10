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

function downloadCurrTab(close) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        download_url(tabs[0].url);
        if (close) chrome.tabs.remove(tabs[0].id);
        window.close();
    });
}

function downloadAllTabs(close) {
    chrome.tabs.query({
        currentWindow: true
    }, function(tabs) {
        for (var i = 0; i < tabs.length; i++) {
            download_url(tabs[i].url);
            if (close) chrome.tabs.remove(tabs[i].id);
        }
        window.close();
    });
}

function downloadAllTabsRight(close) {
    chrome.tabs.query({
        currentWindow: true
    }, function(tabs) {
        var activeIndex = -1;
        for (var i = 0; i < tabs.length; i++) {
            if (tabs[i].active) {
                activeIndex = tabs[i].index;
                break;
            }
        }
        for (var i = 0; i < tabs.length; i++) {
            if (tabs[i].index > activeIndex) {
                download_url(tabs[i].url);
                if (close) chrome.tabs.remove(tabs[i].id);
            }
        }
        window.close();
    });
}

function downloadAllTabsLeft(close) {
    chrome.tabs.query({
        currentWindow: true
    }, function(tabs) {
        var activeIndex = -1;
        for (var i = 0; i < tabs.length; i++) {
            if (tabs[i].active) {
                activeIndex = tabs[i].index;
                break;
            }
        }
        for (var i = 0; i < tabs.length; i++) {
            if (tabs[i].index < activeIndex) {
                download_url(tabs[i].url);
                if (close) chrome.tabs.remove(tabs[i].id);
            }
        }
        window.close();
    });
}

document.getElementById('downloadTabBtn').addEventListener('click', function() {
    downloadCurrTab(false);
});

document.getElementById('downloadTabBtn').addEventListener('auxclick', function(ev) {
    if (ev.button == 1) {
        ev.preventDefault();
        downloadCurrTab(true);
    }
});

document.getElementById('downloadAllTabsBtn').addEventListener('click', function() {
    downloadAllTabs(false);
});

document.getElementById('downloadAllTabsBtn').addEventListener('auxclick', function(ev) {
    if (ev.button == 1) {
        ev.preventDefault();
        downloadAllTabs(true);
    }
});

document.getElementById('downloadAllTabsRightBtn').addEventListener('click', function() {
    downloadAllTabsRight(false);
});

document.getElementById('downloadAllTabsRightBtn').addEventListener('auxclick', function(ev) {
    if (ev.button == 1) {
        ev.preventDefault();
        downloadAllTabsRight(true);
    }
});

document.getElementById('downloadAllTabsLeftBtn').addEventListener('click', function() {
    downloadAllTabsLeft(false);
});

document.getElementById('downloadAllTabsLeftBtn').addEventListener('auxclick', function(ev) {
    if (ev.button == 1) {
        ev.preventDefault();
        downloadAllTabsLeft(true);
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