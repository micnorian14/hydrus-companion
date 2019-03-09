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

function iqdb_lookup(u, disable_send_original_url, lookup3d) {
    chrome.storage.sync.get({
        IQDBFailAlert: DEFAULT_IQDB_FAIL_ALERT,
        IQDBSuccessAlert: DEFAULT_IQDB_SUCCESS_ALERT,
        IQDBRegexFilter1: DEFAULT_IQDB_REGEX,
        IQDBRegexFilter2: DEFAULT_IQDB_REGEX,
        IQDBRegexFilter3: DEFAULT_IQDB_REGEX,
        IQDBSendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
        IQDBSendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
        IQDBSimilarity: DEFAULT_IQDB_SIMILARITY,
        IQDB3FailAlert: DEFAULT_IQDB_FAIL_ALERT,
        IQDB3SuccessAlert: DEFAULT_IQDB_SUCCESS_ALERT,
        IQDB3RegexFilter1: DEFAULT_IQDB_REGEX,
        IQDB3RegexFilter2: DEFAULT_IQDB_REGEX,
        IQDB3RegexFilter3: DEFAULT_IQDB_REGEX,
        IQDB3SendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
        IQDB3SendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
        IQDB3Similarity: DEFAULT_IQDB3_SIMILARITY
    }, function(items) {
        var url_xhr = new XMLHttpRequest();
        var baseUrl = 'https://iqdb.org/';
        var IQDBFailAlert = items.IQDBFailAlert;
        var IQDBSuccessAlert = items.IQDBSuccessAlert;
        var IQDBRegexFilter1 = items.IQDBRegexFilter1;
        var IQDBRegexFilter2 = items.IQDBRegexFilter2;
        var IQDBRegexFilter3 = items.IQDBRegexFilter3;
        var IQDBSendOriginalAlways = items.IQDBSendOriginalAlways;
        var IQDBSendOriginalNoResult = items.IQDBSendOriginalNoResult;
        var IQDBSimilarity = items.IQDBSimilarity;
        var serviceName = 'IQDB';
        var failId = 'iqdbfail';
        var succId = 'iqdbsucc';
        if (lookup3d) {
            baseUrl = 'https://3d.iqdb.org/';
            IQDBFailAlert = items.IQDB3FailAlert;
            IQDBSuccessAlert = items.IQDB3SuccessAlert;
            IQDBRegexFilter1 = items.IQDB3RegexFilter1;
            IQDBRegexFilter2 = items.IQDB3RegexFilter2;
            IQDBRegexFilter3 = items.IQDB3RegexFilter3;
            IQDBSendOriginalAlways = items.IQDB3SendOriginalAlways;
            IQDBSendOriginalNoResult = items.IQDB3SendOriginalNoResult;
            IQDBSimilarity = items.IQDB3Similarity;
            serviceName = 'IQDB (3D)';
            failId = 'iqdb3fail';
            succId = 'iqdb3succ';
        }
        url_xhr.open("GET", baseUrl + format_params({
            url: u
        }), true);
        url_xhr.onreadystatechange = function() {
            if (url_xhr.readyState == 4) {
                var $container = $('<div/>').html(url_xhr.responseText);
                var similarity_regex = new RegExp("[^0-9]([0-9][0-9]?[0-9]?\.?[0-9]?[0-9]?)% similarity");
                var url_filter_regex1 = new RegExp(IQDBRegexFilter1);
                var url_filter_regex2 = new RegExp(IQDBRegexFilter2);
                var url_filter_regex3 = new RegExp(IQDBRegexFilter3);

                var urls = [];
                $container_best = $container.find("table:contains('Best match')").filter(function() {
                    var match = similarity_regex.exec($(this).text());
                    if (match.length == 2 && Number(match[1]) >= Number(IQDBSimilarity)) return true;
                    return false;
                }).first();
                $container_best.find("a").each(function() {
                    var extprefix = get_extension_prefix();
                    var final_url = this.href.replace(extprefix, "https://");
                    urls.push(final_url);
                });
                $container_additional = $container.find("table:contains('Additional match')").filter(function() {
                    var match = similarity_regex.exec($(this).text());
                    if (match.length == 2 && Number(match[1]) >= Number(IQDBSimilarity)) return true;
                    return false;
                });
                $container_additional.each(function() {
                    $(this).find("a").each(function() {
                        var extprefix = get_extension_prefix();
                        var final_url = this.href.replace(extprefix, "https://");
                        urls.push(final_url);
                    });
                });
                $container_possible = $container.find("table:contains('Possible match')").filter(function() {
                    var match = similarity_regex.exec($(this).text());
                    if (match.length == 2 && Number(match[1]) >= Number(IQDBSimilarity)) return true;
                    return false;
                });
                $container_possible.each(function() {
                    $(this).find("a").each(function() {
                        var extprefix = get_extension_prefix();
                        var final_url = this.href.replace(extprefix, "https://");
                        urls.push(final_url);
                    });
                });

                var url_list_filtered = [];

                for (var i = 0; i < urls.length; i++) {
                    if (url_filter_regex1.test(urls[i])) url_list_filtered.push(urls[i]);
                }

                if (url_list_filtered.length == 0) {
                    for (var i = 0; i < urls.length; i++) {
                        if (url_filter_regex2.test(urls[i])) url_list_filtered.push(urls[i]);
                    }
                }

                if (url_list_filtered.length == 0) {
                    for (var i = 0; i < urls.length; i++) {
                        if (url_filter_regex3.test(urls[i])) url_list_filtered.push(urls[i]);
                    }
                }

                urls = url_list_filtered;

                urls = remove_arr_dupes(urls);

                if (urls.length == 0) {
                    if ((!IQDBSendOriginalAlways && !IQDBSendOriginalNoResult) || disable_send_original_url) {
                        if (IQDBFailAlert) {
                            chrome.notifications.create(failId, {
                                type: 'basic',
                                iconUrl: 'icon200.png',
                                title: 'IQDB lookup failed!',
                                message: 'No good match found or couldn\'t parse ' + serviceName + ' response.'
                            });
                        }
                    } else {
                        download_url(u);
                        if (IQDBFailAlert) {
                            chrome.notifications.create(failId, {
                                type: 'basic',
                                iconUrl: 'icon200.png',
                                title: 'IQDB lookup failed!',
                                message: 'No good match found or couldn\'t parse ' + serviceName + ' response. The original URL was sent to Hydrus.'
                            });
                        }
                    }
                } else {
                    if (IQDBSendOriginalAlways && !disable_send_original_url) urls.push(u);
                    for (var i = 0; i < urls.length; i++) {
                        if (urls[i].indexOf("gelbooru") !== -1 && urls[i].indexOf("md5") !== -1) //gelbooru hack: resolve redirect so Hydrus recognizes the URL
                        {
                            resolve_redirect_and_download_url(urls[i]);
                        } else {
                            download_url(urls[i]);
                        }
                    }
                    if (IQDBSuccessAlert) chrome.notifications.create(succId, {
                        type: 'basic',
                        iconUrl: 'icon200.png',
                        title: 'Successful IQDB lookup',
                        message: serviceName + ' lookup successful: ' + urls.length.toString() + ' URLs were sent to Hydrus.'
                    });
                }
            }
        }
        url_xhr.send();
    });
}

function saucenao_lookup(u) {
    chrome.storage.sync.get({
        SauceNaoFailAlert: DEFAULT_SAUCENAO_FAIL_ALERT,
        SauceNaoSuccessAlert: DEFAULT_SAUCENAO_SUCCESS_ALERT,
        SauceNaoRegexFilter1: DEFAULT_SAUCENAO_REGEX,
        SauceNaoRegexFilter2: DEFAULT_SAUCENAO_REGEX,
        SauceNaoRegexFilter3: DEFAULT_SAUCENAO_REGEX,
        SauceNaoSendOriginalAlways: DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS,
        SauceNaoSendOriginalNoResult: DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT,
        SauceNaoSimilarity: DEFAULT_SAUCENAO_SIMILARITY
    }, function(items) {
        var url_xhr = new XMLHttpRequest();
        url_xhr.open("GET", 'https://saucenao.com/search.php' + format_params({
            db: '999',
            url: u
        }), true);
        url_xhr.onreadystatechange = function() {
            if (url_xhr.readyState == 4) {
                var $container = $('<div/>').html(url_xhr.responseText);
                var similarity_regex = new RegExp("^([0-9][0-9]?[0-9]?\.?[0-9]?[0-9]?)%");
                var url_filter_regex1 = new RegExp(items.SauceNaoRegexFilter1);
                var url_filter_regex2 = new RegExp(items.SauceNaoRegexFilter2);
                var url_filter_regex3 = new RegExp(items.SauceNaoRegexFilter3);

                var urls = [];
                $container = $container.find(".resulttablecontent").filter(function() {
                    var match = similarity_regex.exec($(this).find(".resultsimilarityinfo").first().html());
                    if (match.length == 2 && Number(match[1]) >= Number(items.SauceNaoSimilarity)) return true;
                    return false;
                });
                $container.each(function() {
                    $(this).find("a").each(function() {
                        var extprefix = get_extension_prefix();
                        var final_url = this.href.replace(extprefix, "https://");
                        //filter out URLS we don't want
                        if (final_url.indexOf("pixiv.net/member.php?") == -1 && final_url.indexOf("saucenao.com") == -1 && final_url.indexOf("seiga.nicovideo.jp/user/illust/") == -1 && final_url.indexOf("nijie.info/members.php") == -1) {
                            urls.push(final_url);
                        }
                    });
                });

                var url_list_filtered = [];

                for (var i = 0; i < urls.length; i++) {
                    if (url_filter_regex1.test(urls[i])) url_list_filtered.push(urls[i]);
                }

                if (url_list_filtered.length == 0) {
                    for (var i = 0; i < urls.length; i++) {
                        if (url_filter_regex2.test(urls[i])) url_list_filtered.push(urls[i]);
                    }
                }

                if (url_list_filtered.length == 0) {
                    for (var i = 0; i < urls.length; i++) {
                        if (url_filter_regex3.test(urls[i])) url_list_filtered.push(urls[i]);
                    }
                }

                urls = url_list_filtered;

                urls = remove_arr_dupes(urls);

                if (urls.length == 0) {
                    if (!items.SauceNaoSendOriginalNoResult && !items.SauceNaoSendOriginalAlways) {
                        if (items.SauceNaoFailAlert) {
                            chrome.notifications.create('saucenaofail', {
                                type: 'basic',
                                iconUrl: 'icon200.png',
                                title: 'SauceNao lookup failed!',
                                message: 'No good match found or couldn\'t parse SauceNao response.'
                            });
                        }
                    } else {
                        download_url(u);
                        if (items.SauceNaoFailAlert) {
                            chrome.notifications.create('saucenaofail', {
                                type: 'basic',
                                iconUrl: 'icon200.png',
                                title: 'SauceNao lookup failed!',
                                message: 'No good match found or couldn\'t parse SauceNao response. The original URL was sent to Hydrus.'
                            });
                        }
                    }
                } else {
                    if (items.SauceNaoSendOriginalAlways) urls.push(u);
                    for (var i = 0; i < urls.length; i++) download_url(urls[i]);
                    if (items.SauceNaoSuccessAlert) chrome.notifications.create('saucenaosucc', {
                        type: 'basic',
                        iconUrl: 'icon200.png',
                        title: 'Successful SauceNao lookup',
                        message: 'SauceNao lookup successful: ' + urls.length.toString() + ' URLs were sent to Hydrus.'
                    });
                }
            }
        }
        url_xhr.send();
    });
}

function onClickHandler(info, tab) {
    var data = {
        'source': 'contextMenu'
    };
    if (info.hasOwnProperty('srcUrl')) data.srcUrl = info.srcUrl;
    if (info.hasOwnProperty('linkUrl')) data.linkUrl = info.linkUrl;
    if (info.hasOwnProperty('pageUrl')) data.pageUrl = info.pageUrl;
    if (tab && tab.hasOwnProperty('url')) data.tabUrl = tab.url;
    execute_user_action(info.menuItemId, data);
};

chrome.contextMenus.onClicked.addListener(onClickHandler);

function updateBadgeWithURLFileInfo(targetUrl, tabId) {
    chrome.storage.sync.get({
        APIURL: DEFAULT_API_URL,
        APIKey: DEFAULT_API_KEY
    }, function(items) {
        var url_xhr = new XMLHttpRequest();
        url_xhr.open("GET", items.APIURL + '/add_urls/get_url_files' + format_params({
            url: targetUrl
        }), true);
        url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", items.APIKey);

        url_xhr.onreadystatechange = function() {
            if (url_xhr.readyState == 4) {
                if (url_xhr.status == 200) {
                    var response = JSON.parse(url_xhr.responseText)["url_file_statuses"];
                    var inDB = false;
                    var deleted = false;
                    for (var i = 0; i < response.length; i++) {
                        if (response[i]["status"] == 2) inDB = true;
                        if (response[i]["status"] == 3) deleted = true;
                    }
                    if (inDB && deleted) {
                        chrome.browserAction.setBadgeText({
                            text: "✓|🗙",
                            tabId: tabId
                        });
                        chrome.browserAction.setBadgeBackgroundColor({
                            color: "#fdfd96",
                            tabId: tabId
                        });
                    } else if (inDB) {
                        chrome.browserAction.setBadgeText({
                            text: "✓",
                            tabId: tabId
                        });
                        chrome.browserAction.setBadgeBackgroundColor({
                            color: "#77dd77",
                            tabId: tabId
                        });
                    } else if (deleted) {
                        chrome.browserAction.setBadgeText({
                            text: "🗙",
                            tabId: tabId
                        });
                        chrome.browserAction.setBadgeBackgroundColor({
                            color: "#ff6961",
                            tabId: tabId
                        });
                    }
                }
            }
        }

        url_xhr.send();
    });
}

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
                    updateBadgeWithURLFileInfo(tab.url, tabId);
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
    if (cmd.startsWith("action-")) {
        var num = parseInt(cmd.substr(7));
        getMenuConfig(function(MenuConfigRaw) {
            var menuConfig = JSON.parse(MenuConfigRaw);
            for (var i = 0; i < menuConfig.length; i++) {
                if (menuConfig[i].hasOwnProperty('shortcuts')) {
                    if (menuConfig[i]['shortcuts'].includes(num)) {
                        execute_user_action(menuConfig[i]["id"], {
                            "source": "shortcut"
                        });
                    }
                }
            }
        });

    }
});

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.what == "popupButtonClicked") {
        execute_user_action(request.id, {
            source: 'popupButton',
            'middleClick': request.middleClick
        });
    }
});

chrome.contextMenus.removeAll(function() {
    recreate_menus();
});

function get_selection_links(callback) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        if (chrome.runtime.lastError) {
            console.error(chrome.runtime.lastError);
        } //fuck you, firefox
        chrome.tabs.sendMessage(tabs[0].id, {
            what: "getSelection"
        }, function(response) {

            var url = response.url;
            var pathname = new URL(url).pathname;
            url = url.substring(0, url.indexOf(pathname));
            if (!url.endsWith("/")) url = url + "/";

            var subject = response.subject;
            var body = response.body;

            var $container = $('<div/>').html(response.body);

            var urls = [];

            $container.find("a").each(function() {
                var extprefix = get_extension_prefix();
                var final_url = this.href.replace(extprefix + chrome.runtime.id + "/", url);
                if (extprefix.startsWith("moz")) {
                    var uuid_regex = new RegExp("^moz-extension://[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}/");
                    final_url = final_url.replace(uuid_regex, url);
                }
                if (final_url.length > 0 && final_url.indexOf(extprefix) == -1 && final_url.indexOf("_generated_background_page.html") == -1)
                    urls.push(final_url);
            });

            urls = remove_arr_dupes(urls);

            callback(urls);
        })
    })
}

/*
function download_selection_links() {
            if (get_extension_prefix().startsWith("moz")) //FUCK YOU firefox, can't use confirm from background page
            {
                for (var i = 0; i < urls.length; i++) download_url(urls[i]);
                chrome.notifications.create('sendlinks', {
                    type: 'basic',
                    iconUrl: 'icon200.png',
                    title: 'URLs from selection sent to Hydrus',
                    message: urls.length.toString() + ' URLs were sent to Hydrus.'
                });
            } else {
                if (urls.length == 0) {
                    chrome.extension.getBackgroundPage().alert("No URLs found in the selection!");
                } else {
                    if (chrome.extension.getBackgroundPage().confirm('Are you sure you want to send the following ' + urls.length.toString() + ' URLs to Hydrus?\n' + urls.join('\n'))) {
                        for (var i = 0; i < urls.length; i++) download_url(urls[i]);
                        chrome.notifications.create('sendlinks', {
                            type: 'basic',
                            iconUrl: 'icon200.png',
                            title: 'URLs from selection sent to Hydrus',
                            message: urls.length.toString() + ' URLs were sent to Hydrus.'
                        });
                    }
                }
            }
        });
    });
};*/

/*
 * function downloadCurrTab(close) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        download_url(tabs[0].url);
        if (close) chrome.tabs.remove(tabs[0].id);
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
    });
}*/
function open_links_action(a, items) {
    var delay = 0;
    if (a.hasOwnProperty('delay')) delay = a['delay'] * 1000;
    get_selection_links(function(urls) {
        if (urls.length == 0) {
            chrome.notifications.create('open_links_fail' + get_random_id(items.CompactNotifications), {
                type: 'basic',
                iconUrl: 'icon200.png',
                title: 'Open links: no links found',
                message: "There were no links found in the current page's selection!"
            });
        } else {
            customConfirm('Are you sure you want to open the following ' + urls.length.toString() + ' URLs in separate tabs?\n' + urls.join('\n'),
                function(result) {
                    if (result) {
                        for (var j = 0; j < urls.length; j++) {
                            if (delay > 0 && j > 0) {
                                function outer(k) {
                                    setTimeout(function() {
                                        chrome.tabs.create({
                                            url: urls[k],
                                            active: false
                                        });
                                    }, delay * k);
                                }
                                outer(j);
                            } else {
                                chrome.tabs.create({
                                    url: urls[j],
                                    active: false
                                });
                            }
                        }
                    }
                });
        }
    });
}

function execute_user_action(action_id, action_data) {
    getMenuConfig(function(MenuConfigRaw) {
        chrome.storage.sync.get({
            CompactNotifications: DEFAULT_COMPACT_NOTIFICATIONS
        }, function(items) {
            var menuConfig = JSON.parse(MenuConfigRaw);
            for (var i = 0; i < menuConfig.length; i++) {
                var a = menuConfig[i];
                if (a['id'] == action_id) {
                    if (a['action'] == 'open_links') {
                        open_links_action(a, items);
                    } else if (a['action'] == 'send_to_hydrus') {
                        //TODO
                    } else if (a['action'] == 'simple_lookup') {
                        //TODO
                    } else if (a['action'] == 'iqdb') {
                        //TODO
                    } else if (a['action'] == 'iqdb3d') {
                        //TODO
                    } else if (a['action'] == 'saucenao') {
                        //TODO
                    } else if (a['action'] == 'iqdb_saucenao') {
                        //TODO
                    } else if (a['action'] == 'send_current_tab') {
                        //TODO
                    } else if (a['action'] == 'send_all_tabs') {
                        //TODO
                    } else if (a['action'] == 'send_tabs_right') {
                        //TODO
                    } else if (a['action'] == 'send_tabs_left') {
                        //TODO
                    } else if (a['action'] == 'send_selected_tabs') {
                        //TODO
                    } else if (a['action'] == 'send_tabs_url_filter') {
                        //TODO
                    }
                }
            }
        });
    });
}