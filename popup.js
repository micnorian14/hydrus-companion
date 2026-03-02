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

function updateClientText(resp) {
    if (resp.clientID != '') {
        document.getElementById('clientText').textContent = 'Client ID: ' + resp.clientID;
        document.getElementById('currentClient').classList.remove('hidden');
    } else {
        document.getElementById('currentClient').classList.add('hidden');
    }
}

function updateInstanceText(resp) {
    if (resp.clientID != '') {
        document.getElementById('hydClientText').textContent = 'Instance ID: ' + resp.instanceID;
        document.getElementById('hydCurrentClient').classList.remove('hidden');
    } else {
        document.getElementById('hydCurrentClient').classList.add('hidden');
    }
}

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError.message);
    }
    if (request.what == "updateClient") {
        updateClientText(request);
        sendResponse({});
    } else
    if (request.what == "updateInstance") {
        updateInstanceText(request);
        sendResponse({});
    } else
    if(request.what == "updateTabInfo") {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, updateCurrTabInfo);
    }
});

function getGroupName(id) {
    if (id.startsWith('#')) {
        return id.split('_')[0].substring(1);
    }
    return null;
}

function createGroupContainer(items) {
    const container = document.createElement('div');
    container.style.display = 'flex';
    //container.style.gap = '2px'; // Space between buttons.
    container.style.width = '100%';
    //container.style.marginTop = '2px'; // !NOTICE: Some theme requred to add this. but working without problem in default theme and some other theme. idk why that others not follow the default theme.

    //const margin = 2; // margin between buttons.
    //const totalMargin = (items.length - 1) * margin;
    //const buttonWidth = `calc((100% - ${totalMargin}px) / ${items.length})`;

    items.forEach(item => {
        const button = elementFromStr(`<button id="${item.id}" style="height: auto;`
            /*+`width: ${buttonWidth};
            font-size: 1.2em;
            line-height: 1.2;
            height: auto;
            min-height: 60px;
            padding: 4px;`*/
        +`">${item.title}</button>`);
        container.appendChild(button);
    });

    return container;
}

function generate_buttons() {
    getMultiItemConfig(function(MenuConfigRaw) {
        var menuConfig = JSON.parse(MenuConfigRaw);
        let currentGroup = [];
        let currentGroupName = null;

        function processGroup() {
            if (currentGroup.length > 0) {
                let container = createGroupContainer(currentGroup);
                document.getElementById('buttons').appendChild(container);
                const firstButton = container.querySelector('button');
                if (firstButton) {
                    const styles = getComputedStyle(firstButton);
                    const marginTop = parseFloat(styles.marginTop);
                    const marginBottom = parseFloat(styles.marginBottom);
                    const totalMargin = marginTop + marginBottom;
                    container.style.gap = `${totalMargin}px`;
                }
                currentGroup = [];
            }
        }

        for (var i = 0; i < menuConfig.length; i++) {
            if (isMenuDisabled(menuConfig[i]) || isMenuHidden(menuConfig[i])) continue;
            if (getActualContexts(menuConfig[i]).includes('popup')) {
                const groupName = getGroupName(menuConfig[i].id);

                if (!groupName) {
                    // Process any existing group before adding non-grouped item
                    processGroup();
                    /*// Add regular button with break and same styling as grouped buttons
                    document.getElementById('buttons').appendChild(
                        elementFromStr(`<button id="${menuConfig[i].id}" style="
                            width: 100%;
                            line-height: 1.2;
                            height: auto;
                            min-height: 60px;
                            padding: 4px;
                        ">${menuConfig[i].title}</button><br>`)
                    );*/
                    document.getElementById('buttons').appendChild(elementFromStr('<button id="' + menuConfig[i]['id'] + '">' + menuConfig[i]['title'] + '</button><br>'));
                } else {
                    if (groupName !== currentGroupName) {
                        processGroup();
                        currentGroupName = groupName;
                    }
                    currentGroup.push(menuConfig[i]);
                }
            }
        }
        // Process any remaining group
        processGroup();
        for (var i = 0; i < menuConfig.length; i++) {
            if (isMenuDisabled(menuConfig[i]) || isMenuHidden(menuConfig[i])) continue;
            if (getActualContexts(menuConfig[i]).includes('popup')) {
                function outer(j) {
                    const element = document.getElementById(menuConfig[j].id);
                    element.addEventListener('click', function(ev) {
                        chrome.runtime.sendMessage({
                            what: "popupButtonClicked",
                            id: menuConfig[j].id,
                            middleClick: false
                        });
                        window.close();
                    });
                    element.addEventListener('auxclick', function(ev) {
                        if (ev.button == 1) {
                            ev.preventDefault();
                        }
                        chrome.runtime.sendMessage({
                            what: "popupButtonClicked",
                            id: menuConfig[j].id,
                            middleClick: ev.button == 1
                        });
                        window.close();
                    });
                };
                outer(i);
            }
        }
    });
}

function updateCurrTabInfo(tabs) {
    var tab = tabs[0];
    var tabtype = document.getElementById("tabtype");
    var match = document.getElementById("match");
    let subinfo = document.getElementById("hydl_subscription_info");
    let subbuttons = document.getElementById("hydl_subscription_buttons");
    let delsubbtn = document.getElementById("hydl_del_sub");
    withCurrentClientCredentials(function(items) {
        subinfo.classList.add("hidden");
        if(items.PrimaryAPI == "hydownloader") {
            match.textContent = "Recognized by gallery-dl: no information";
            tabtype.textContent = "Recognized for subscription: no information";
            subinfo.innerHTML = "Looking up subscription information...";
            subinfo.classList.remove("hidden");
        }
        urlInfoLookup(items.PrimaryAPI, tab.url, items.PrimaryURL, items.PrimaryKey, items.NetworkTimeout, false, function(resp) {
            if(items.PrimaryAPI == "hydrus")
            {
                match.textContent = "Matches: " + resp["match_name"];
                tabtype.textContent = "URL type: " + resp["url_type_string"];
                subinfo.classList.add("hidden");
                subbuttons.classList.add("hidden");
            } else if(items.PrimaryAPI == "hydownloader")
            {
                let gdl = resp["gallerydl_downloader"];
                let hdl = resp["sub_downloader"];
                let existingsubs = resp["existing_subscriptions"].length;
                let archivedSubCount = 0;
                for(let i = 0; i < resp["existing_subscriptions"].length; ++i) {
                  if(resp["existing_subscriptions"][i].hasOwnProperty("archived") && resp["existing_subscriptions"][i]["archived"] == 1)
                  {
                    ++archivedSubCount;
                  }
                }
                if(gdl === "") gdl = "no";
                if(hdl === "") hdl = "no";
                match.textContent = "Recognized by gallery-dl: "+gdl;
                tabtype.textContent = "Recognized for subscription: "+hdl;
                subinfo.textContent = ``
                if(hdl === "no")
                {
                    subinfo.innerHTML = "Not recognized as subscribable by hydownloader";
                    subinfo.classList.remove("hidden");
                    subbuttons.classList.add("hidden");
                } else
                {
                    subinfo.innerHTML = `This page is subscribable by hydownloader using the <b>${hdl}</b> downloader, with keyword <b>${resp["sub_keywords"]}</b>. There ${existingsubs === 1 ? "is" : "are"} <b>${existingsubs}</b> existing subscription${existingsubs === 1 ? "" : "s"} ${archivedSubCount > 0 ? "(" + archivedSubCount + " archived) " : ""}for this downloader and keyword.`
                    subinfo.classList.remove("hidden");
                    subbuttons.classList.remove("hidden");
                    subbuttons.dataset.existingSubData = JSON.stringify(resp);
                    if(existingsubs > 0) {
                        delsubbtn.classList.remove("hidden");
                    } else {
                        delsubbtn.classList.add("hidden");
                    }
                }
            }
        }, function(status) {});
    });
}

function closeWindow() {
    if(extension_prefix.startsWith("moz")) { //we are on m*zilla shitfox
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

document.getElementById("hydl_add_sub").addEventListener('click', function(ev) {
    chrome.runtime.sendMessage({
        what: "addSubscription",
        subsData: document.getElementById("hydl_subscription_buttons").dataset.existingSubData
    });
});

document.getElementById("hydl_del_sub").addEventListener('click', function(ev) {
    chrome.runtime.sendMessage({
        what: "deleteSubscriptions",
        subsData: document.getElementById("hydl_subscription_buttons").dataset.existingSubData
    });
});

generate_buttons();

document.getElementById('currentClient').classList.add('hidden');
document.getElementById('hydCurrentClient').classList.add('hidden');

chrome.runtime.sendMessage({
        'what': 'needClientUpdate'
    }
);

chrome.runtime.sendMessage({
        'what': 'needInstanceUpdate'
    }
);

hc_storage_get({
    SmolPopup: DEFAULT_SMOL_POPUP
}, function(items) {
    if (items.SmolPopup) {
        document.head.appendChild(elementFromStr("<style>body { width: 250px; } button { height: 40px; } @supports not ( -moz-appearance:none) { button { font-size: 1.0em; } } @supports ( -moz-appearance:none) { button { font-size: 0.8em; } }</style>"));
    }
});

// fix for firefox only. because in firefox when the content too long and scrollbar appear, it is appear on top of the popup content. which will make a few content hidden behind.
function checkScrollbar() {
    const bodyElement = document.body;
    bodyElement.classList.toggle('has-scroll', bodyElement.scrollHeight > bodyElement.clientHeight);
}

// Only add event listeners if browser is Firefox
if (typeof browser !== "undefined") {
    window.addEventListener('load', checkScrollbar);
    window.addEventListener('resize', checkScrollbar);
}
