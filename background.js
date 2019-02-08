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

function onClickHandler(info, tab) {
    if (info.menuItemId == "sendFile") {
        if (info.hasOwnProperty('srcUrl')) {
            download_url(info.srcUrl);
        } else {
            download_url(info.linkUrl);
        }
    } else if (info.menuItemId == "sendLink") {
        download_url(info.linkUrl);
    } else if (info.menuItemId == "sendPage") {
        download_url(info.pageUrl);
    } else if (info.menuItemId == "sendSelection") {
        //TODO
    }
};

chrome.contextMenus.onClicked.addListener(onClickHandler);

chrome.runtime.onInstalled.addListener(function() {
    chrome.contextMenus.create({
        "title": "Send file to Hydrus",
        "contexts": ["image", "video", "audio"],
        "id": "sendFile"
    });
    chrome.contextMenus.create({
        "title": "Send link to Hydrus",
        "contexts": ["link"],
        "id": "sendLink"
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
});

function updateBadge(tabId, changeInfo, tab) {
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
                    var badgeText = "???";
                    switch (resp['url_type']) {
                        case 0:
                            badgeText = "Post";
                            break;
                        case 1:
                            badgeText = "WTF";
                            break;
                        case 2:
                            badgeText = "File";
                            break;
                        case 3:
                            badgeText = "Gall";
                            break;
                        case 4:
                            badgeText = "Watch";
                            break;
                    }
                    chrome.browserAction.setBadgeText({
                        text: badgeText,
                        tabId: tabId
                    });
                    chrome.browserAction.setBadgeBackgroundColor({
                        color: "#242424",
                        tabId: tabId
                    });
                }
            }
        };
        url_xhr.send();
    });
}

chrome.tabs.onActivated.addListener(function(activeInfo) {
    chrome.tabs.get(activeInfo.tabId, function(tab) {
        updateBadge(tab.id, {}, tab);
    });
})

chrome.tabs.onCreated.addListener(function(tab) {
    updateBadge(tab.id, {}, tab);
})

chrome.tabs.onUpdated.addListener(function(tabId, changeInfo, tab) {
    if (tab.active) {
        updateBadge(tabId, changeInfo, tab);
    }
})

chrome.commands.onCommand.addListener(function(cmd) {
    if (cmd == "current-page-to-hydrus") {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, function(tabs) {
            download_url(tabs[0].url);
        });
    }
})