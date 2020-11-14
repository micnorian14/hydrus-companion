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

function updateQueueText(resp) {
    if (resp.jobCount > 0) {
        if (resp.jobCount == 1) {
            $('#queueText').text('Currently there is 1 job in the queue.');
        } else {
            $('#queueText').text('Currently there are ' + resp.jobCount.toString() + ' jobs in the queue.');
        }
        $('#queue').show();
    } else {
        $('#queue').hide();
    }
}

function updateClientText(resp) {
    if (resp.clientID != '') {
        $('#clientText').text('Client ID: ' + resp.clientID);
        $('#currentClient').show();
    } else {
        $('#currentClient').hide();
    }
}

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError.message);
    }
    if (request.what == "updateQueue") {
        updateQueueText(request);
        sendResponse({});
    } else
    if (request.what == "updateClient") {
        updateClientText(request);
        sendResponse({});
    }
});

function generate_buttons() {
    getMultiItemConfig(function(MenuConfigRaw) {
        var menuConfig = JSON.parse(MenuConfigRaw);
        var menuItems = 0;
        for (var i = 0; i < menuConfig.length; i++) {
            if (isMenuDisabled(menuConfig[i]) || isMenuHidden(menuConfig[i])) continue;
            if (getActualContexts(menuConfig[i]).includes('popup')) {
                function outer(j) {
                    $('#buttons').append('<button id="' + menuConfig[j]['id'] + '">' + menuConfig[j]['title'] + '</button><br>');
                    document.getElementById(menuConfig[j]['id']).addEventListener('click', function(ev) {
                        chrome.runtime.sendMessage({
                            what: "popupButtonClicked",
                            id: menuConfig[j]['id'],
                            middleClick: false
                        });
                        window.close();
                    });
                    document.getElementById(menuConfig[j]['id']).addEventListener('auxclick', function(ev) {
                        if (ev.button == 1) {
                            ev.preventDefault();
                        }
                        chrome.runtime.sendMessage({
                            what: "popupButtonClicked",
                            id: menuConfig[j]['id'],
                            middleClick: ev.button == 1
                        });
                        window.close();
                    });
                };
                outer(i);
                menuItems++;
            }
        }
        if (menuItems > 0) {
            $('button').last().addClass('lastbutton');
        }
    });
}

function updateCurrTabInfo(tabs) {
    var tab = tabs[0];
    var tabtype = document.getElementById("tabtype");
    var match = document.getElementById("match");
    withCurrentClientCredentials(function(items) {
        urlInfoLookup(tab.url, items.APIURL, items.APIKey, items.NetworkTimeout, function(resp) {
            match.textContent = "Matches: " + resp["match_name"];
            tabtype.textContent = "URL type: " + resp["url_type_string"];
        }, function(status) {});
    });
}

function closeWindow() {
    if(get_extension_prefix().startsWith("moz")) { //we are on m*zilla shitfox
        setTimeout(window.close, 250);
    } else {
        window.close();
    }
}

for (const action of document.querySelectorAll('.close-window-action')) {
    action.addEventListener('click', closeWindow);
}

chrome.tabs.query({
    active: true,
    currentWindow: true
}, updateCurrTabInfo);

generate_buttons();

$('#currentClient').hide();
$('#queue').hide();

chrome.runtime.sendMessage({
        'what': 'needQueueUpdate'
    }
    /*, function(resp) {
        updateQueueText(resp);
    }*/
);

chrome.runtime.sendMessage({
        'what': 'needClientUpdate'
    }
    /*, function(resp) {
        updateClientText(resp);
    }*/
);

chrome.storage.sync.get({
    SmolPopup: DEFAULT_SMOL_POPUP
}, function(items) {
    if (items.SmolPopup) {
        $("<style>body { width: 250px; } button { height: 40px; } @supports not ( -moz-appearance:none) { button { font-size: 1.0em; } } @supports ( -moz-appearance:none) { button { font-size: 0.8em; } }</style>").appendTo("head")
    }
});
