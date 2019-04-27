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
    getMenuConfig(function(MenuConfigRaw) {
        var menuConfig = JSON.parse(MenuConfigRaw);
        var menuItems = 0;
        for (var i = 0; i < menuConfig.length; i++) {
            if(isMenuDisabled(menuConfig[i])) continue;
            if (menuConfig[i]['contexts'].includes('popup')) {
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
