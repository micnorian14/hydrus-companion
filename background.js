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

var queueJobCount = 0;
var autoCookieCounter = 0;
var autoCookieOK = true;

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customAlert(text) {
    //Disabling this for now as it is also broken on some chromium-based browsers like vivaldi
    /*
     *  if (!extension_prefix.startsWith("moz")) {
     *      chrome.extension.getBackgroundPage().alert(text);
     *      return;
}*/
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "alert",
            'text': text
        }, function(response) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
        })
    });
};

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customPrompt(text, defaultText, callback) {
    //Disabling this for now as it is also broken on some chromium-based browsers like vivaldi
    /*if (!extension_prefix.startsWith("moz")) {
     *      callback(chrome.extension.getBackgroundPage().prompt(text, defaultText));
     *      return;
}*/
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "prompt",
            'text': text,
            'defaultText': defaultText
        }, function(response) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
                        callback(response.result);
        })
    });
};

//This function wouldn't be necessary if mozilla devs weren't fucking niggers and supported alert/prompt/confirm in background pages like chromium
//Fuck you mozilla, hope firefox dies
function customConfirm(text, callback) {
    //Disabling this for now as it is also broken on some chromium-based browsers like vivaldi
    /*if (!extension_prefix.startsWith("moz")) {
     *      callback(chrome.extension.getBackgroundPage().confirm(text));
     *      return;
}*/
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {
            'what': "confirm",
            'text': text
        }, function(response) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
                        callback(response.result);
        })
    });
};

function remove_arr_dupes(a) {
    var temp = {};
    for (var i = 0; i < a.length; i++) temp[a[i]] = true;
    return Object.keys(temp);
}

function isImageURL(str) {
    return /.*\.(jpg|png|jpeg|bmp|gif|flif|heif|heic|webp|djvu|tiff|tif)$/.test(str.toLowerCase());
}

function containsSelector(element, selector, text) {
    var elements = element.querySelectorAll(selector);
    return Array.from(elements).filter(function(element) {
        return RegExp(text).test(element.textContent);
    });
};

function setCurrentClient(curr_id, callback) {
    chrome.storage.local.get({
        DoNotSyncCurrentClient: DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT,
    }, function(local_items) {
        chrome.storage.local.set({
            CurrentClient: curr_id
        }, function() {
            if(local_items.DoNotSyncCurrentClient) {
                callback();
            } else {
                hc_storage_set({
                    CurrentClient: curr_id
                }, callback);
            }
        });
    });
}

function setCurrentInstance(curr_id, callback) {
    chrome.storage.local.get({
        DoNotSyncCurrentClient: DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT,
    }, function(local_items) {
        chrome.storage.local.set({
            HyDCurrentClient: curr_id
        }, function() {
            if(local_items.DoNotSyncCurrentClient) {
                callback();
            } else {
                hc_storage_set({
                    HyDCurrentClient: curr_id
                }, callback);
            }
        });
    });
}

function increaseQueueJobCount(n) {
    queueJobCount += n;
    chrome.runtime.sendMessage({
        'what': 'updateQueue',
        'jobCount': queueJobCount
    });
}

function decreaseQueueJobCount(n) {
    queueJobCount -= n;
    if (queueJobCount < 0) queueJobCount = 0;
    chrome.runtime.sendMessage({
        'what': 'updateQueue',
        'jobCount': queueJobCount
    });
}

function parseServiceKeyMappings(mappings) {
  if(typeof mappings !== 'string') return mappings;
  let split_lines = mappings.split('\n');
  let mapping = {};
  for(line of split_lines) {
    line = line.trim();
    if(line.length === 0) continue;
    if(line.indexOf(":") === -1) continue;
    let split_line = line.split(":");
    let key = split_line[split_line.length-1].trim();
    split_line.pop();
    let sname =  split_line.join(":").trim();
    mapping[sname] = key;
  }
  return mapping;
}

function mapNamesToServiceKeys(obj, mappings) {
  mappings = parseServiceKeyMappings(mappings);
  newObj = {};
  for(sname in obj) {
    newObj[keyForService(sname, mappings)] = obj[sname];
  }
  return newObj;
}

function keyForService(name_str, mappings) {
  mappings = parseServiceKeyMappings(mappings);
  if(!mappings.hasOwnProperty(name_str)) {
    notify_error({}, "missing_mapping_"+name_str, `No service key for tag service ${name_str}!`, `A tag service with name ${name_str} appears in the configuration without a corresponding Hydrus service key! You can set up a mapping for this name in the extension options (see the tag service name/key mappings input field). Whatever operation triggered this error has likely failed.`);
  }
  return mappings[name_str];
}

function fileMetadataLookup(hash, apiurl, apikey, timeout, callback_succ, callback_always) {
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("GET", apiurl + '/get_files/file_metadata' + format_params({
        hashes: '["' + hash + '"]'
    }), true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);
    url_xhr.onload = (e) => {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
            if (url_xhr.status == 200) {
                var response = JSON.parse(url_xhr.responseText)["metadata"][0];
                if (response) callback_succ(response);
            }
            callback_always(url_xhr.status);
    }
    url_xhr.onerror = (e) => {
        callback_always(url_xhr.status);
    }
    url_xhr.timeout = timeout;
    url_xhr.ontimeout = (e) => {
        callback_always(url_xhr.status);
    }
    url_xhr.send();
}

function addTagToService(hash, tag, tag_service, is_remote_service, apiurl, apikey, timeout, serviceKeyMappings, callback) {
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("POST", apiurl + '/add_tags/add_tags', true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);
    url_xhr.setRequestHeader("Content-Type", "application/json");
    url_xhr.onload = (e) => callback(url_xhr.status);
    url_xhr.onerror = (e) => callback(url_xhr.status);
    url_xhr.timeout = timeout;
    url_xhr.ontimeout = (e) => callback(url_xhr.status);
    var req_data = {
        hash: hash,
        service_keys_to_tags: {}
    };
    req_data.service_keys_to_tags[keyForService(tag_service, serviceKeyMappings)] = [tag]
    url_xhr.send(JSON.stringify(req_data));
}

function removeTagFromService(hash, tag, tag_service, is_remote_service, apiurl, apikey, timeout, serviceKeyMappings, callback) {
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("POST", apiurl + '/add_tags/add_tags', true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);
    url_xhr.setRequestHeader("Content-Type", "application/json");
    url_xhr.onload = (e) => callback(url_xhr.status);
    url_xhr.onerror = (e) => callback(url_xhr.status);
    url_xhr.timeout = timeout;
    url_xhr.ontimeout = (e) => callback(url_xhr.status);
    var req_data = {};
    if (is_remote_service) {
        req_data = {
            hash: hash,
            service_keys_to_actions_to_tags: {}
        };
        req_data.service_keys_to_actions_to_tags[keyForService(tag_service, serviceKeyMappings)] = {
            "4": [
                [tag, "Hydrus Companion sequential image tagger (via API)"]
            ]
        }
    } else {
        req_data = {
            hash: hash,
            service_keys_to_actions_to_tags: {}
        };
        req_data.service_keys_to_actions_to_tags[keyForService(tag_service, serviceKeyMappings)] = {
            "1": [tag]
        }
    }
    url_xhr.send(JSON.stringify(req_data));
}

function get_final_original_urls(action, url, tab_urls_titles)
{
  if(action.hasOwnProperty('prefer_tab_url') && tab_urls_titles.length > 0) {
    if(action.prefer_tab_url == "only") {
      return [tab_urls_titles[0].tabUrl];
    } else if(action.prefer_tab_url == "both") {
      return [url, tab_urls_titles[0].tabUrl];
    }
  }
  return [url];
}

function iqdb_lookup(u, lookup3d, action, items, tags_page_data, prefix, disable_send_original, tab_urls_titles, continue_callback) {
    var url_xhr = new XMLHttpRequest();
    var baseUrl = 'https://iqdb.org/';
    var serviceName = 'IQDB';
    var failId = 'iqdbfail';
    var succId = 'iqdbsucc';
    if (lookup3d) {
        baseUrl = 'https://3d.iqdb.org/';
        serviceName = 'IQDB (3D)';
        failId = 'iqdb3fail';
        succId = 'iqdb3succ';
    }
    let appName = action.hasOwnProperty("api") && action.api === "hydownloader" ? "hydownloader": "Hydrus";
    url_xhr.open("GET", baseUrl + format_params({
        url: u
    }), true);
    url_xhr.onload = (e) => {
            var container = document.createElement('div');
            container.innerHTML = url_xhr.responseText;
            var similarity_regex = new RegExp("[^0-9]([0-9][0-9]?[0-9]?\.?[0-9]?[0-9]?)% similarity");
            var urls = [];
            var extprefix = extension_prefix;
            container_best = [...containsSelector(container, "table", 'Best match')].filter(function(e) {
                var match = similarity_regex.exec(e.textContent);
                if (match.length == 2 && Number(match[1]) >= Number(items.IQDBSimilarity)) return true;
                return false;
            });
            if(container_best.length > 0)
            {
                container_best[0].querySelectorAll("a").forEach(function(e) {
                    var final_url = e.href.replace(extprefix, "https://");
                    urls.push(final_url);
                });
            }
            container_additional = [...containsSelector(container, "table", 'Additional match')].filter(function(e) {
                var match = similarity_regex.exec(e.textContent);
                if (match.length == 2 && Number(match[1]) >= Number(items.IQDBSimilarity)) return true;
                return false;
            });
            container_additional.forEach(function(elem) {
                elem.querySelectorAll("a").forEach(function(e) {
                    var final_url = e.href.replace(extprefix, "https://");
                    urls.push(final_url);
                });
            });
            container_possible = [...containsSelector(container, "table", 'Possible match')].filter(function(e) {
                var match = similarity_regex.exec(e.textContent);
                if (match.length == 2 && Number(match[1]) >= Number(items.IQDBSimilarity)) return true;
                return false;
            });
            container_possible.forEach(function(elem) {
                elem.querySelectorAll("a").forEach(function(e) {
                    var final_url = e.href.replace(extprefix, "https://");
                    urls.push(final_url);
                });
            });

            if (items.IQDBRegexFilters.length > 0) {
                var url_list_filtered = [];

                for (var i = 0; i < items.IQDBRegexFilters.length; i++) {
                    for (var j = 0; j < urls.length; j++) {
                        if (RegExp(items.IQDBRegexFilters[i]).test(urls[j])) url_list_filtered.push(urls[j]);
                    }
                    if (url_list_filtered.length > 0) break;
                }

                urls = url_list_filtered;
            }

            urls = remove_arr_dupes(urls);

            if (urls.length == 0) {
                if ((!items.IQDBSendOriginalAlways && !items.IQDBSendOriginalNoResult) || disable_send_original) {
                    notify_error(action, failId, serviceName + ' lookup failed!', 'No good match found or couldn\'t parse ' + serviceName + ' response.', prefix);
                } else {
                    const original_urls = get_final_original_urls(action, u, tab_urls_titles);
                    for(let uu of original_urls) {
                      download_url(uu, tags_page_data, action, prefix);
                    }
                    notify_error(action, failId, serviceName + ' lookup failed!', 'No good match found or couldn\'t parse ' + serviceName + ` response. The original URL was sent to ${appName}.`, prefix);
                }
                continue_callback(false);
            } else {
                if (items.IQDBSendOriginalAlways && !disable_send_original) urls.push(u);
                for (var i = 0; i < urls.length; i++) {
                    if ((urls[i].indexOf("gelbooru") !== -1 && urls[i].indexOf("md5") !== -1) || (urls[i].indexOf("danbooru") !== -1 && urls[i].indexOf("show") !== -1)) //gelbooru hack: resolve redirect so Hydrus recognizes the URL
                    {
                        resolve_redirect_and_download_url(urls[i], tags_page_data, action, items.LookupNetworkTimeout, prefix);
                    } else {
                        download_url(urls[i], tags_page_data, action, prefix);
                    }
                }
                notify_succ(action, succId, 'Successful IQDB lookup', serviceName + ' lookup successful: ' + urls.length.toString() + (urls.length == 1 ? ` URL was sent to ${appName}.` : ` URLs were sent to ${appName}.`), prefix);
                continue_callback(true);
            }
    }
    url_xhr.onerror = (e) => {
        if ((!items.IQDBSendOriginalAlways && !items.IQDBSendOriginalNoResult) || disable_send_original) {
            notify_error(action, failId, serviceName + ' lookup failed!', 'Network error.', prefix);
        } else {
            const original_urls = get_final_original_urls(action, u, tab_urls_titles);
            for(let uu of original_urls) {
              download_url(uu, tags_page_data, action, prefix);
            }
            notify_error(action, failId, serviceName + ' lookup failed!', 'Network error.', prefix);
        }
        continue_callback(false);
    }
    url_xhr.timeout = items.LookupNetworkTimeout;
    url_xhr.ontimeout = (e) => {
        if ((!items.IQDBSendOriginalAlways && !items.IQDBSendOriginalNoResult) || disable_send_original) {
            notify_error(action, failId, serviceName + ' lookup failed!', 'Network timeout.', prefix);
        } else {
            const original_urls = get_final_original_urls(action, u, tab_urls_titles);
            for(let uu of original_urls) {
              download_url(uu, tags_page_data, action, prefix);
            }
            notify_error(action, failId, serviceName + ' lookup failed!', 'Network timeout.', prefix);
        }
        continue_callback(false);
    }
    url_xhr.send();
}

function saucenao_lookup(u, action, items, tags_page_data, prefix, disable_send_original, tab_urls_titles, continue_callback) {
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("GET", 'https://saucenao.com/search.php' + format_params({
        db: '999',
        url: u
    }), true);
    let appName = action.hasOwnProperty("api") && action.api === "hydownloader" ? "hydownloader": "Hydrus";
    url_xhr.onload = (e) => {
            var container = elementFromStr('<div/>');
            container.innerHTML = url_xhr.responseText;
            var similarity_regex = new RegExp("^([0-9][0-9]?[0-9]?\.?[0-9]?[0-9]?)%");

            var urls = [];
            const resulttablecontent = container.querySelectorAll(".resulttablecontent");
            container = [...resulttablecontent].filter(e => {
                let first_sim = e.querySelector(".resultsimilarityinfo").textContent;
                let match = similarity_regex.exec(first_sim);
                if (match.length == 2 && Number(match[1]) >= Number(items.SauceNaoSimilarity)) return true;
                return false;
            });
            const extprefix = extension_prefix;
            container.forEach(elem => {
                elem.querySelectorAll("a").forEach(e => {
                    var final_url = e.href.replace(extprefix, "https://");
                    //filter out URLS we don't want
                    if (final_url.indexOf("pixiv.net/en/users/") == -1 && final_url.indexOf("pixiv.net/users/") == -1 && final_url.indexOf("pixiv.net/member.php?") == -1 && final_url.indexOf("saucenao.com") == -1 && final_url.indexOf("seiga.nicovideo.jp/user/illust/") == -1 && final_url.indexOf("nijie.info/members.php") == -1) {
                        urls.push(final_url);
                    }
                });
            });

            if (items.SauceNaoRegexFilters.length > 0) {
                var url_list_filtered = [];

                for (var i = 0; i < items.SauceNaoRegexFilters.length; i++) {
                    for (var j = 0; j < urls.length; j++) {
                        if (RegExp(items.SauceNaoRegexFilters[i]).test(urls[j])) url_list_filtered.push(urls[j]);
                    }
                    if (url_list_filtered.length > 0) break;
                }

                urls = url_list_filtered;
            }

            urls = remove_arr_dupes(urls);

            if (urls.length == 0) {
                if ((!items.SauceNaoSendOriginalAlways && !items.SauceNaoSendOriginalNoResult) || disable_send_original) {
                    notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'No good match found or couldn\'t parse SauceNao response.', prefix);
                } else {
                    const original_urls = get_final_original_urls(action, u, tab_urls_titles);
                    for(let uu of original_urls) {
                      download_url(uu, tags_page_data, action, prefix);
                    }
                    notify_error(action, "saucenaofail", 'SauceNao lookup failed!', `No good match found or couldn\'t parse SauceNao response. The original URL was sent to ${appName}.`, prefix);
                }
                continue_callback(false);
            } else {
                if (items.SauceNaoSendOriginalAlways && !disable_send_original) urls.push(u);
                for (var i = 0; i < urls.length; i++) {
                    if ((urls[i].indexOf("gelbooru") !== -1 && urls[i].indexOf("md5") !== -1) || (urls[i].indexOf("danbooru") !== -1 && urls[i].indexOf("show") !== -1)) //gelbooru hack: resolve redirect so Hydrus recognizes the URL
                    {
                        resolve_redirect_and_download_url(urls[i], tags_page_data, action, items.LookupNetworkTimeout, prefix);
                    } else {
                        download_url(urls[i], tags_page_data, action, prefix);
                    }
                }
                notify_succ(action, "saucenaosucc", 'Successful SauceNao lookup', 'SauceNao lookup successful: ' + urls.length.toString() + (urls.length == 1 ? ` URL was sent to ${appName}.` : ` URLs were sent to ${appName}.`), prefix);
                continue_callback(true);
            }
    }
    url_xhr.onerror = (e) => {
        if ((!items.SauceNaoSendOriginalAlways && !items.SauceNaoSendOriginalNoResult) || disable_send_original) {
            notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'Network error.', prefix);
        } else {
            const original_urls = get_final_original_urls(action, u, tab_urls_titles);
            for(let uu of original_urls) {
              download_url(uu, tags_page_data, action, prefix);
            }
            notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'Network error.', prefix);
        }
        continue_callback(false);
    }
    url_xhr.timeout = items.LookupNetworkTimeout;
    url_xhr.ontimeout = (e) => {
        if ((!items.SauceNaoSendOriginalAlways && !items.SauceNaoSendOriginalNoResult) || disable_send_original) {
            notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'Network timeout.', prefix);
        } else {
            const original_urls = get_final_original_urls(action, u, tab_urls_titles);
            for(let uu of original_urls) {
              download_url(uu, tags_page_data, action, prefix);
            }
            notify_error(action, "saucenaofail", 'SauceNao lookup failed!', 'Network timeout.', prefix);
        }
        continue_callback(false);
    }
    url_xhr.send();
}

function onClickHandler(info, tab) {
    var data = {
        'source': 'contextMenu'
    };
    if (info.hasOwnProperty('srcUrl')) data.srcUrl = info.srcUrl;
    if (info.hasOwnProperty('linkUrl')) data.linkUrl = info.linkUrl;
    if (info.hasOwnProperty('pageUrl')) data.pageUrl = info.pageUrl;
    if (tab && tab.hasOwnProperty('url')) data.tabUrl = tab.url;
    if (tab && tab.hasOwnProperty('id')) data.tabId = tab.id;
    if (tab && tab.hasOwnProperty('title')) data.tabTitle = tab.title;
    execute_user_action(info.menuItemId, data);
};

chrome.contextMenus.onClicked.addListener(onClickHandler);

function updateBadgeWithURLFileInfo(targetUrl, tabId, badgeTitle) {
    withCurrentClientCredentials(function(items) {
        fileStatusLookup(items.PrimaryAPI, targetUrl, items.PrimaryURL, items.PrimaryKey, items.NetworkTimeout, function(response) {
            let dbStatus = extractDatabaseStatus(items.PrimaryAPI, response);
            let inDB = dbStatus[0];
            let deleted = dbStatus[1];
            let anchorFound = dbStatus[2];
            let inHyDownloaderDB = dbStatus[3];
            let deletedDupe = dbStatus[5];
            let dupeText = '';
            if(deletedDupe) {
              dupeText = ' (some of them from the duplicate filter)';
            }
            if(!inDB && !deleted) inDB = inHyDownloaderDB;
            if (inDB && deleted) {
                badgeTitle = `There are both deleted${dupeText} and currently in DB files with the current page URL in the database.\n\n`+badgeTitle;
                chrome.browserAction.setBadgeText({
                    text: "✓|🗙",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
                chrome.browserAction.setBadgeBackgroundColor({
                    color: "#fdfd96",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            } else if (inDB) {
                badgeTitle = "There are files with the current page URL in the database.\n\n"+badgeTitle;
                chrome.browserAction.setBadgeText({
                    text: "✓",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
                chrome.browserAction.setBadgeBackgroundColor({
                    color: "#77dd77",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            } else if (deleted) {
                badgeTitle = `There are deleted${dupeText} files with the current page URL in the database.\n\n`+badgeTitle;
                chrome.browserAction.setBadgeText({
                    text: "🗙",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
                chrome.browserAction.setBadgeBackgroundColor({
                    color: "#ff6961",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            } else if (anchorFound) {
                badgeTitle = "The current page URL was not found in the database, but it matches a hydownloader anchor.\n\n"+badgeTitle;
                chrome.browserAction.setBadgeText({
                    text: "⚓",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
                chrome.browserAction.setBadgeBackgroundColor({
                    color: "#5555ff",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            } else {
                hc_storage_get({
                    ExtensionBadgeColor: DEFAULT_EXTENSION_BADGE_COLOR
                }, function(opts) {
                    chrome.browserAction.setBadgeBackgroundColor({
                        color: opts.ExtensionBadgeColor,
                        tabId: tabId
                    }, function() {
                        if (chrome.runtime.lastError) {
                            console.log(chrome.runtime.lastError.message);
                        }
                    });
                });
                badgeTitle = "There are no files with the current page URL in the database.\n\n"+badgeTitle;
            }
            chrome.browserAction.setTitle({
                title: badgeTitle,
                tabId: tabId
            }, function() {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
            });
        }, function(status) {});
    });
}

function updateBadge(tabId, changeInfo, tab) {
    hc_storage_get({
        ExtensionBadgeColor: DEFAULT_EXTENSION_BADGE_COLOR,
        PrimaryAPI: DEFAULT_PRIMARY_API
    }, function(opts) {
        let badgeTitle = DEFAULT_BADGE_TITLE;
        if (is_valid_url_for_lookup(tab.url, false)) {
            withCurrentClientCredentials(function(items) {
                urlInfoLookup(tab.url, items.PrimaryURL, items.PrimaryKey, items.NetworkTimeout, function(resp) {
                    var badgeText = "???";
                    let skipURLFileInfo = false;
                    if(items.PrimaryAPI === "hydrus")
                    {
                        switch (resp['url_type']) {
                            case 0:
                                badgeTitle = "The current page URL is recognized by Hydrus as a post URL.\n\n"+badgeTitle;
                                badgeText = "Post";
                                break;
                            case 1:
                                badgeTitle = "What.\n"+badgeTitle;
                                badgeText = "WTF";
                                break;
                            case 2:
                                badgeTitle = "The current page URL is recognized by Hydrus as a file URL.\n\n"+badgeTitle;
                                badgeText = "File";
                                break;
                            case 3:
                                badgeTitle = "The current page URL is recognized by Hydrus as a gallery URL.\n\n"+badgeTitle;
                                badgeText = "Gall";
                                break;
                            case 4:
                                badgeTitle = "The current page URL is recognized by Hydrus as a watcher URL.\n\n"+badgeTitle;
                                badgeText = "Watch";
                                break;
                            default:
                                badgeTitle = "Hydrus does not recognize the current page URL.\n\n"+badgeTitle;
                                break;
                        }
                    } else if(items.PrimaryAPI === "hydownloader")
                    {
                        let existingSubCount = resp['existing_subscriptions'].length;
                        let archivedSubCount = 0;
                        for(let i = 0; i < resp["existing_subscriptions"].length; ++i) {
                          if(resp["existing_subscriptions"][i].hasOwnProperty("archived") && resp["existing_subscriptions"][i]["archived"] == 1)
                          {
                            ++archivedSubCount;
                          }
                        }
                        if(resp['sub_downloader'] != '')
                        {
                            if(existingSubCount > 0)
                            {
                                badgeText = "S✓";
                                skipURLFileInfo = true;
                            } else
                            {
                                badgeText = "Sub";
                            }
                            badgeTitle = `The current page is recognized by hydownloader as subscribable, with downloader ${resp['sub_downloader']} and keyword ${resp['sub_keywords']}. There ${existingSubCount === 1 ? "is" : "are"} ${existingSubCount} existing subscription${existingSubCount === 1 ? "" : "s"} ${archivedSubCount > 0 ? "(" + archivedSubCount + " archived) " : ""}for this downloader and keyword.\n\n`+badgeTitle;
                        }
                        else if(resp['gallerydl_downloader'] != '')
                        {
                            badgeText = "Dl";
                            badgeTitle = `The current page is recognized by gallery-dl as downloadable, with downloader ${resp['gallerydl_downloader']}.\n\n`+badgeTitle;
                        }
                        else
                        {
                            badgeTitle = "hydownloader does not recognize the current page URL.\n\n"+badgeTitle;
                        }
                    }
                    chrome.browserAction.setBadgeText({
                        text: badgeText,
                        tabId: tabId
                    }, function() {
                        if (chrome.runtime.lastError) {
                            console.log(chrome.runtime.lastError.message);
                        }
                    });
                    chrome.browserAction.setBadgeBackgroundColor({
                        color: skipURLFileInfo ? "#77dd77" : "#808080",
                        tabId: tabId
                    }, function() {
                        if (chrome.runtime.lastError) {
                            console.log(chrome.runtime.lastError.message);
                        }
                    });
                    chrome.browserAction.setTitle({
                        title: badgeTitle,
                        tabId: tabId
                    }, function() {
                        if (chrome.runtime.lastError) {
                            console.log(chrome.runtime.lastError.message);
                        }
                    });
                    if(!skipURLFileInfo) updateBadgeWithURLFileInfo(tab.url, tabId, badgeTitle);
                }, function(status) {});
            });
        } else {
            let targetAppName = opts.PrimaryAPI === "hydownloader" ? "hydownloader" : "Hydrus";
            badgeTitle = `The current page URL is not valid for lookup in ${targetAppName}.\n\n`+badgeTitle;
            chrome.browserAction.setTitle({
                title: badgeTitle,
                tabId: tabId
            }, function() {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
            });
            chrome.browserAction.setBadgeText({
                text: "???",
                tabId: tabId
            }, function() {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
            });
            chrome.browserAction.setBadgeBackgroundColor({
                color: opts.ExtensionBadgeColor,
                tabId: tabId
            }, function() {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
            });
        }
    });
}

chrome.tabs.onActivated.addListener(function(activeInfo) {
    chrome.tabs.get(activeInfo.tabId, function(tab) {
        if(tab) updateBadge(tab.id, {}, tab);
    });
})

chrome.tabs.onCreated.addListener(function(tab) {
    if(tab) updateBadge(tab.id, {}, tab);
})

chrome.tabs.onUpdated.addListener(function(tabId, changeInfo, tab) {
    if (tab && tab.active) {
        updateBadge(tabId, changeInfo, tab);
    }
})

chrome.tabs.onRemoved.addListener(function(tabId, removeInfo) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        if (tabs[0] !== undefined) updateBadge(tabs[0].id, {}, tabs[0]);
    });
})

chrome.commands.onCommand.addListener(function(cmd) {
    if (cmd.startsWith("action-")) {
        var num = parseInt(cmd.substr(7));
        getMultiItemConfig(function(MenuConfigRaw) {
            chrome.tabs.query({
                active: true,
                currentWindow: true
            }, function(tabs) {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError);
                } //fuck you, firefox
                var menuConfig = JSON.parse(MenuConfigRaw);
                for (var i = 0; i < menuConfig.length; i++) {
                    if (!isMenuDisabled(menuConfig[i]) && menuConfig[i].hasOwnProperty('shortcuts')) {
                        if (menuConfig[i]['shortcuts'].includes(num)) {
                            execute_user_action(menuConfig[i]["id"], {
                                "source": "shortcut",
                                tabUrl: tabs.length > 0 && tabs[0].hasOwnProperty('url') ? tabs[0].url : '',
                                tabTitle: tabs.length > 0 && tabs[0].hasOwnProperty('title') ? tabs[0].title : ''
                            });
                        }
                    }
                }
            });
        });
    }
});

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError.message);
    }
    if (request.what == "popupButtonClicked") {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, function(tabs) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError);
            } //fuck you, firefox
            execute_user_action(request.id, {
                source: 'popupButton',
                'middleClick': request.middleClick,
                tabUrl: tabs.length > 0 && tabs[0].hasOwnProperty('url') ? tabs[0].url : '',
                tabTitle: tabs.length > 0 && tabs[0].hasOwnProperty('title') ? tabs[0].title : ''
            });
        });
    } else if (request.what == "needQueueUpdate") {
        chrome.runtime.sendMessage({
            'what': 'updateQueue',
            'jobCount': queueJobCount
        });
    } else if (request.what == "inlineLinkDownload") {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, function(tabs) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError);
            } //fuck you, firefox
            execute_user_action(request.id, {
                source: 'inline_link',
                linkUrl: request.url,
                inline_tags: request.tags,
                tabUrl: tabs.length > 0 && tabs[0].hasOwnProperty('url') ? tabs[0].url : '',
                tabTitle: tabs.length > 0 && tabs[0].hasOwnProperty('title') ? tabs[0].title : ''
            });
        });
    } else if (request.what == "inlineLinkDownloadMultiple") {
        chrome.tabs.query({
            active: true,
            currentWindow: true
        }, function(tabs) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError);
            } //fuck you, firefox
            execute_user_action(request.id, {
                source: 'inline_link_multiple',
                urls: request.urls,
                inline_tags: request.tags,
                tabUrl: tabs.length > 0 && tabs[0].hasOwnProperty('url') ? tabs[0].url : '',
                tabTitle: tabs.length > 0 && tabs[0].hasOwnProperty('title') ? tabs[0].title : ''
            });
        });
    } else if (request.what == "openURLsWithDelay") {
        open_links_with_delay(request.urls, request.delay);
    } else if (request.what == "needClientUpdate") {
        withCurrentClientCredentials(function(items) {
            chrome.runtime.sendMessage({
                'what': 'updateClient',
                'clientID': items.CurrentClient
            });
        });
        return true;
    } else if (request.what == "needInstanceUpdate") {
        withCurrentClientCredentials(function(items) {
            chrome.runtime.sendMessage({
                'what': 'updateInstance',
                'clientID': items.HyDCurrentClient
            });
        });
        return true;
    } else if (request.what == "fileStatusLookup") {
        fileStatusLookup(request.api, request.url, request.apiurl, request.apikey, request.timeout, function(response) {
            sendResponse(response);
        }, function() {});
        return true;
    } else if (request.what == "urlInfoLookup") {
        urlInfoLookup(request.url, request.apiurl, request.apikey, request.timeout, function(response) {
            sendResponse(response);
        }, function(status) {});
        return true;
    } else if (request.what == "fileMetadataLookup") {
        fileMetadataLookup(request.hash, request.apiurl, request.apikey, request.timeout, function(response) {
            sendResponse(response);
        }, function(status) {});
        return true;
    } else if (request.what == "addTagToService") {
        addTagToService(request.hash, request.tag, request.tag_service, request.is_remote_service, request.apiurl, request.apikey, request.timeout, request.serviceKeyMappings, function(response) {
            sendResponse(response);
        });
        return true;
    } else if (request.what == "removeTagFromService") {
        removeTagFromService(request.hash, request.tag, request.tag_service, request.is_remote_service, request.apiurl, request.apikey, request.timeout, request.serviceKeyMappings, function(response) {
            sendResponse(response);
        });
        return true;
    } else if(request.what == "deleteSubscriptions") {
        let subsData = JSON.parse(request.subsData);
        let ids = [];
        for(let i = 0; i < subsData["existing_subscriptions"].length; ++i)
        {
            ids.push(subsData["existing_subscriptions"][i].id);
        }
        withCurrentClientCredentials(function(items) {
            let xhr = new XMLHttpRequest();
            xhr.open("POST", items.HyDownloaderURL + '/delete_subscriptions', true);
            xhr.setRequestHeader("HyDownloader-Access-Key", items.HyDownloaderAccessKey);
            xhr.setRequestHeader("Content-Type", "application/json");
            xhr.timeout = items.NetworkTimeout;
            xhr.onload = (e) => {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
                chrome.runtime.sendMessage({'what': 'updateTabInfo'});
                if(xhr.status == 200)
                {
                    notify_succ({}, 'delsubs_succ', 'Subscriptions deleted', 'Subscriptions deleted!', '');
                }
            }
            xhr.onerror = (e) => {
                notify_error({}, 'fail_add_sub', 'Failed to add subscription', `Error: failed to add subscription (HTTP status: ${xhr.status})`, '');
            }
            xhr.ontimeout = (e) => {
                notify_error({}, 'fail_add_sub', 'Failed to add subscription', `Error: failed to add subscription (network timeout)`, '');
            }
            xhr.send(JSON.stringify({'ids': ids}));
        });
        sendResponse({});
        return true;
    } else if(request.what == "addSubscription") {
        let subsData = JSON.parse(request.subsData);
        withCurrentClientCredentials(function(items) {
          hc_storage_get({
            SubAskForStartPaused: DEFAULT_SUB_ASK_FOR_START_PAUSED,
            SubAskForCheckInterval: DEFAULT_SUB_ASK_FOR_CHECK_INTERVAL,
            SubAskForAdditionalTags: DEFAULT_SUB_ASK_FOR_ADDITIONAL_TAGS,
            SubAskForAbortAfter: DEFAULT_SUB_ASK_FOR_ABORT_AFTER,
            SubDefaultStartPaused: DEFAULT_SUB_DEFAULT_START_PAUSED,
            SubDefaultCheckInterval: DEFAULT_SUB_DEFAULT_CHECK_INTERVAL,
            SubDefaultAdditionalTags: DEFAULT_SUB_DEFAULT_ADDITIONAL_TAGS,
            SubDefaultAbortAfter: DEFAULT_SUB_DEFAULT_ABORT_AFTER
          }, function(cfg) {
             let skipPromptFn = defVal => ((a, b, c) => c(defVal));
             let skipPromptFn2 = defVal => ((a, b) => b(defVal));
             let ivalFn = cfg.SubAskForCheckInterval ? customPrompt : skipPromptFn(cfg.SubDefaultCheckInterval);
             let additionalTagsFn = cfg.SubAskForAdditionalTags ? customPrompt : skipPromptFn(cfg.SubDefaultAdditionalTags);
             let abortAfterFn = cfg.SubAskForAbortAfter ? customPrompt : skipPromptFn(cfg.SubDefaultAbortAfter);
             let startPausedFn = cfg.SubAskForStartPaused ? customConfirm : skipPromptFn2(cfg.SubDefaultStartPaused);
             ivalFn('Check interval in hours:', cfg.SubDefaultCheckInterval, function(interval_result) {
                let interval = Number(interval_result) * 3600;
                if(interval !== interval || interval < 0.1) return; //nan
                additionalTagsFn('Additional tags:', cfg.SubDefaultAdditionalTags, function(additional_tags_result) {
                  abortAfterFn('Stop after this many already seen files:', cfg.SubDefaultAbortAfter, function(abort_after_result) {
                    let abort_after = Number(abort_after_result);
                    if(abort_after !== abort_after || abort_after < 1) return;
                    startPausedFn('Start paused?', function(start_paused_result) {
                      add_subscription(subsData["sub_downloader"], subsData["sub_keywords"], {}, interval, start_paused_result, additional_tags_result, abort_after)
                    });
                  });
                });
             });
          });
        });
        sendResponse({});
        return true;
    }
});

function add_subscription(downloader, keywords, dataFromConfig, interval, pause, additional_data, abort_after) {
  withCurrentClientCredentials(function(items) {
    let newSub = {
      "keywords": keywords,
      "downloader": downloader
    };
    if(interval !== undefined) {
      newSub['check_interval'] = interval
    }
    if(abort_after !== undefined) {
      newSub['abort_after'] = abort_after
    }
    if(pause !== undefined) {
      newSub['paused'] = pause
    }
    if(typeof additional_data == "string" && additional_data.length > 0) {
        newSub["additional_data"] = additional_data;
    }
    if(dataFromConfig !== undefined) {
      for(const key in dataFromConfig) {
        if(!newSub.hasOwnProperty(key)) {
          newSub[key] = dataFromConfig[key];
        }
      }
    }
    let xhr = new XMLHttpRequest();
    xhr.open("POST", items.HyDownloaderURL + '/add_or_update_subscriptions', true);
    xhr.setRequestHeader("HyDownloader-Access-Key", items.HyDownloaderAccessKey);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.timeout = items.NetworkTimeout;
    xhr.onload = (e) => {
        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError.message);
        }
        chrome.runtime.sendMessage({'what': 'updateTabInfo'});
        if(xhr.status == 200)
        {
            notify_succ({}, 'addsub_succ', 'Subscription added', `Subscription with downloader ${downloader} and keyword ${keywords} added!`, '');
        }
    }
    xhr.onerror = (e) => {
        notify_error({}, 'fail_add_sub', 'Failed to add subscription', `Error: failed to add subscription (HTTP status: ${xhr.status})`, '');
    }
    xhr.ontimeout = (e) => {
        notify_error({}, 'fail_add_sub', 'Failed to add subscription', `Error: failed to add subscription (network timeout)`, '');
    }
    xhr.send(JSON.stringify([newSub]));
  });
}

chrome.contextMenus.removeAll(function() {
    recreate_menus();
});

function notify_internal(a, id, title, text, prefix, error) {
    hc_storage_get({
        CompactNotifications: DEFAULT_COMPACT_NOTIFICATIONS,
        RandomizeNotificationTitles: DEFAULT_RANDOMIZE_NOTIFICATION_TITLES
    }, function(items) {
        var randomID = get_random_id(items.CompactNotifications);
        var randomIDTitle = get_random_id(!items.RandomizeNotificationTitles);
        if(items.RandomizeNotificationTitles) {
            randomIDTitle = ' ['+randomIDTitle.substring(0,7)+']';
        }
        var do_notify = true;
        if (a.hasOwnProperty(prefix + 'notify')) {
            if (a[prefix + 'notify'] == 'never') {
                do_notify = false;
            } else if (a[prefix + 'notify'] == 'on_fail') {
                do_notify = error;
            }
        }
        if (do_notify) {
            chrome.notifications.create(id + randomID, {
                type: 'basic',
                iconUrl: 'icon200.png',
                title: title + randomIDTitle,
                message: text
            });
        }
    });
}

function notify_error(a, id, title, text, prefix = '') {
    notify_internal(a, id, title, text, prefix, true);
}

function notify_succ(a, id, title, text, prefix = '') {
    notify_internal(a, id, title, text, prefix, false);
}

function resolve_redirect_and_download_url(url_to_dl, tag_page_data, action, timeout, prefix = '') {
    var req = new XMLHttpRequest();
    req.onload = (e) => download_url(req.responseURL, tag_page_data, action, prefix);
    req.timeout = timeout;
    req.ontimeout = (e) => notify_error(action, "resolve_redirect_timeout", "Failed to resolve redirect", "Network timeout. URL was: "+url_to_dl, prefix);
    req.onerror = (e) => notify_error(action, "resolve_redirect_error", "Failed to resolve redirect", "Network error. URL was: "+url_to_dl, prefix);
    req.open('GET', url_to_dl, true);
    req.send();
}

function get_template_occurrences(pattern, string) {
    const re = new RegExp("!"+pattern+"\\{([0-9]+)\\}", "g");
    let m;
    let res = [];

    do {
        m = re.exec(string);
        if (m) res.push(Number(m[1]));
    } while (m);
    return res;
}

function try_sub_template(pattern, tab_url_title) {
    let result = pattern[3];
    let fail = false;

    if (pattern[0] != '') {
        var match = RegExp(pattern[0]).exec(tab_url_title.url);
        if (match != null) {
            const nums = get_template_occurrences("fileUrl", result);
            for (var i = 0; i < nums.length; i++) {
                if(nums[i] >= match.length) {
                    fail = true;
                    continue;
                }
                result = replaceAll(result, "!fileUrl{" + nums[i].toString() + "}", match[nums[i]]);
            }
        } else {
            fail = true;
        }
    }

    if (pattern[1] != '') {
        var match = RegExp(pattern[1]).exec(tab_url_title.tabUrl);
        if (match != null) {
            const nums = get_template_occurrences("tabUrl", result);
            for (var i = 0; i < nums.length; i++) {
                if(nums[i] >= match.length) {
                    fail = true;
                    continue;
                }
                result = replaceAll(result, "!tabUrl{" + nums[i].toString() + "}", match[nums[i]]);
            }
        } else {
            fail = true;
        }
    }

    if (pattern[2] != '') {
        var match = RegExp(pattern[2]).exec(tab_url_title.tabTitle);
        if (match != null) {
            const nums = get_template_occurrences("tabTitle", result);
            for (var i = 0; i < nums.length; i++) {
                if(nums[i] >= match.length) {
                    fail = true;
                    continue;
                }
                result = replaceAll(result, "!tabTitle{" + nums[i].toString() + "}", match[nums[i]]);
            }
        } else {
            fail = true;
        }
    }

    return { fail: fail, result: result };
}

function send_cookies(action, cookies, callback) {
    withCurrentClientCredentials(function(items) {
        var ck_xhr = new XMLHttpRequest();
        let api = "hydrus";
        let targetAppName = "Hydrus";
        if(action.hasOwnProperty("api") && action.api == "hydownloader") api = "hydownloader";
        if(api === "hydrus")
        {
            ck_xhr.open("POST", items.APIURL + '/manage_cookies/set_cookies', true);
            ck_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", items.APIKey);
        } else if(api === "hydownloader")
        {
            targetAppName = "hydownloader";
            ck_xhr.open("POST", items.HyDownloaderURL + '/set_cookies', true);
            ck_xhr.setRequestHeader("HyDownloader-Access-Key", items.HyDownloaderAccessKey);
        }
        ck_xhr.setRequestHeader("Content-Type", "application/json");
        ck_xhr.onload = (e) => {
                if (ck_xhr.status == 200) {
                    if(callback === undefined) {
                        notify_succ(action, 'cookiesend_succ', `Cookies sent to ${targetAppName}`, `Cookies were successfully sent to ${targetAppName}.`, '');
                    } else {
                        callback(true);
                    }
                } else {
                    if(callback === undefined) {
                        notify_error(action, 'cookiesend_fail', `Failed to send cookies to ${targetAppName}`, `Failed to send cookies to ${targetAppName} (status: ${ck_xhr.status}). Is ${targetAppName} running and is the API set up correctly?`, '');
                    } else {
                        callback(false);
                    }
                }
        }
        ck_xhr.timeout = items.NetworkTimeout;
        ck_xhr.ontimeout = (e) => {
            if(callback === undefined) {
                notify_error(action, 'cookiesend_fail', `Failed to send cookies to ${targetAppName}`, `Failed to send cookies to ${targetAppName} due to network timeout. Is ${targetAppName} running and is the API set up correctly?`, '');
            } else {
                callback(false);
            }
        }
        ck_xhr.onerror = (e) => {
            if(callback === undefined) {
                notify_error(action, 'cookiesend_fail', `Failed to send cookies to ${targetAppName}`, `Failed to send cookies to ${targetAppName} due to a network error. Is ${targetAppName} running and is the API set up correctly?`, '');
            } else {
                callback(false);
            }
        }
        var req_data = {
            cookies: cookies
        };
        ck_xhr.send(JSON.stringify(req_data));
    }, action);
}

function associate_url_with_hashes(credentials, url, hashes, action) {
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("POST", credentials.APIURL + '/add_urls/associate_url', true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", credentials.APIKey);
    url_xhr.setRequestHeader("Content-Type", "application/json");
    url_xhr.onload = (e) => {
                if (url_xhr.status == 500) {
                    notify_error(action, 'urlassocerror', 'Error while associating URL', 'Internal server error (500), URL was: ' + url, '');
                } else if (url_xhr.status == 401) {
                    notify_error(action, 'urlassocerror', 'Error while associating URL', 'Missing or insufficient access (401), URL was: ' + url, '');
                } else if (url_xhr.status == 403) {
                    notify_error(action, 'urlassocerror', 'Error while associating URL', 'Missing or insufficient access (403), URL was: ' + url, '');
                } else if (url_xhr.status != 200) {
                    notify_error(action, 'urlassocerror', 'Error while associating URL', `Unknown error (status: ${url_xhr.status}), URL was: ${url}`, '');
                } else if (url_xhr.status == 200) {
                    notify_succ(action, 'urlassoc', 'URL associated to hashes', `Associated URL ${url} to ${hashes.length} hash`+(hashes.length != 1 ? 'es' : ''), '');
                }
        }
    url_xhr.timeout = credentials.NetworkTimeout;
    url_xhr.ontimeout = (e) => {
        notify_error(action, 'urlassocerror', 'Error while associating URL', 'Network timeout, URL was: ' + url, '');
    }
    url_xhr.onerror = (e) => {
        notify_error(action, 'urlassocerror', 'Error while associating URL', 'Network error (maybe Hydrus is not running?), URL was: ' + url, '');
    }
    var req_data = {
            url_to_add: url,
            hashes: hashes
    };
    url_xhr.send(JSON.stringify(req_data));
}

function download_url(url_to_dl, tag_page_data, action, prefix = '', tab_url_title = {}, highlight_src_on_page) {
    withCurrentClientCredentials((items) => {
        let api = "hydrus";
        if(action.hasOwnProperty("api") && action.api === "hydownloader") api = "hydownloader";
        let targetAppName = api === "hydownloader" ? "hydownloader" : "Hydrus";
        if(action.hasOwnProperty('rewrite_url')) {
            tab_url_title.url = url_to_dl;
            if (!tab_url_title.hasOwnProperty("tabUrl")) tab_url_title.tabUrl = '';
            if (!tab_url_title.hasOwnProperty("tabTitle")) tab_url_title.tabTitle = '';
            let res = try_sub_template(action.rewrite_url, tab_url_title);
            let error_policy = "continue";
            if(action.rewrite_url.length > 4) error_policy = action.rewrite_url[4];
            if (!res.fail || (res.fail && error_policy == "continue")) {
                url_to_dl = res.result;
            } else {
                if(error_policy == "continue_original") {

                } else if(error_policy == "fail_silent") {
                    return;
                } else if(error_policy == "fail_notify") {
                    notify_error({}, 'fail_rewrite_url', 'Error: failure in rewrite_url', `The URL was NOT sent to ${targetAppName}. The URL was: `+url_to_dl+'. The failed rule:\n'+JSON.stringify(action.rewrite_url), '');
                    return;
                }
            }
        }

        if(action.hasOwnProperty('associate_with_hashes') && api === "hydrus") {
            associate_url_with_hashes(items, url_to_dl, action.associate_with_hashes, action);
            return;
        }
        if(action.hasOwnProperty('send_cookies') && action.send_cookies) {
            var cookie_params = {
                    'keep_session_cookies': !(action.hasOwnProperty('keep_session_cookies') && !action.keep_session_cookies),
                    'ignore_cookie_blacklist': action.hasOwnProperty('ignore_cookie_blacklist') && action.ignore_cookie_blacklist,
                    'ignore_cookie_whitelist': action.hasOwnProperty('ignore_cookie_whitelist') && action.ignore_cookie_whitelist,
                    'api': api
            };
            download_or_send_cookies('preemptive', cookie_params, {}, url_to_dl, (succ) => {
                if(!succ) {
                    notify_error(action, 'preemptive_cookie_fail', `Failed to preemptively send cookies to ${targetAppName}`, `Failed to preemptively send cookies to ${targetAppName} before sending the URL: ${url_to_dl}. The URL will be sent regardless.`, '');
                }
                download_url_internal(items, url_to_dl, tag_page_data, action, prefix, tab_url_title, highlight_src_on_page);
            });
        } else {
            download_url_internal(items, url_to_dl, tag_page_data, action, prefix, tab_url_title, highlight_src_on_page);
        }
    }, action);
}

function download_url_internal(credentials, url_to_dl, tag_page_data, action, prefix, tab_url_title, highlight_src_on_page) {
        let api = "hydrus";
        let targetAppName = api === "hydrus" ? "Hydrus" : "hydownloader";
        if(action.hasOwnProperty("api") && action.api === "hydownloader") api = "hydownloader";
        hc_storage_get({
            GalleryWarning: DEFAULT_GALLERY_WARNING
        }, function(opts) {
            if (api === "hydrus" && opts.GalleryWarning && url_to_dl.indexOf("pixiv.net") == -1) {
                urlInfoLookup(url_to_dl, credentials.APIURL, credentials.APIKey, credentials.NetworkTimeout, function(resp) {
                    switch (resp['url_type']) {
                        case 3:
                            customAlert("The URL you are sending to Hydrus (" + url_to_dl + ") is recognized by Hydrus as a gallery URL. Due to a limitation in the Hydrus API, it is possible that instead of the entire gallery, only one page will be downloaded. To get the entire gallery, open a gallery downloader page in Hydrus and add your query there manually. You can turn this warning off in the extension options.");
                            break;
                    }
                }, function(status) {});
            }
        });
        var url_xhr = new XMLHttpRequest();
        if(api === "hydrus")
        {
            url_xhr.open("POST", credentials.APIURL + '/add_urls/add_url', true);
            url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", credentials.APIKey);
        } else if(api === "hydownloader")
        {
            url_xhr.open("POST", credentials.HyDownloaderURL + '/add_or_update_urls', true);
            url_xhr.setRequestHeader("HyDownloader-Access-Key", credentials.HyDownloaderAccessKey);
        }
        url_xhr.setRequestHeader("Content-Type", "application/json");
        url_xhr.onload = (e) => {
                if (url_xhr.status == 500) {
                    notify_error(action, 'urlerror', 'Error while adding URL', 'Internal server error (500), URL was: ' + url_to_dl, prefix);
                } else if (url_xhr.status == 401) {
                    notify_error(action, 'urlerror', 'Error while adding URL', 'Missing or insufficient access (401), URL was: ' + url_to_dl, prefix);
                } else if (url_xhr.status == 403) {
                    notify_error(action, 'urlerror', 'Error while adding URL', 'Missing or insufficient access (403), URL was: ' + url_to_dl, prefix);
                } else if (url_xhr.status != 200) {
                    notify_error(action, 'urlerror', 'Error while adding URL', `Unknown error (status: ${url_xhr.status}), URL was: ${url_to_dl}`, prefix);
                } else if (url_xhr.status == 200) {
                    if(highlight_src_on_page) {
                        highlight_url_on_page(url_to_dl);
                    }
                }
        }
        url_xhr.timeout = credentials.NetworkTimeout;
        url_xhr.ontimeout = (e) => {
            notify_error(action, 'urlerror', 'Error while adding URL', 'Network timeout, URL was: ' + url_to_dl, prefix);
        }
        url_xhr.onerror = (e) => {
            notify_error(action, 'urlerror', 'Error while adding URL', `Network error (maybe ${targetAppName} is not running?), URL was: ` + url_to_dl, prefix);
        }
        var req_data = {
            url: url_to_dl
        };
        if (tag_page_data.hasOwnProperty('destination_page_name')) {
            req_data.destination_page_name = tag_page_data.destination_page_name;
        }
        if (tag_page_data.hasOwnProperty('service_names_to_tags')) {
            req_data.service_keys_to_additional_tags = mapNamesToServiceKeys(JSON.parse(JSON.stringify(tag_page_data.service_names_to_tags)), credentials.ServiceKeyMappings);
        }

        let fail_because_of_non_matching_tags_from_url = false;
        if (action.hasOwnProperty('tags_from_url')) {
            tab_url_title.url = url_to_dl;
            if (!tab_url_title.hasOwnProperty("tabUrl")) tab_url_title.tabUrl = '';
            if (!tab_url_title.hasOwnProperty("tabTitle")) tab_url_title.tabTitle = '';
            for (var tag_service in action.tags_from_url) {
                var items = action.tags_from_url[tag_service];
                for (var i = 0; i < items.length; i++) {
                    let res = try_sub_template(items[i], tab_url_title);
                    let error_policy = "skip_silent";
                    if(items[i].length > 4) error_policy = items[i][4];
                    if (!res.fail) {
                        const serviceKey = keyForService(tag_service, credentials.ServiceKeyMappings);
                        if (req_data.service_keys_to_additional_tags.hasOwnProperty(serviceKey)) {
                            req_data.service_keys_to_additional_tags[serviceKey].push(res.result);
                        } else {
                            req_data.service_keys_to_additional_tags[serviceKey] = [res.result];
                        }
                    } else {
                        if(error_policy == "skip_silent") {

                        } else if(error_policy == "skip_notify") {
                            notify_error({}, 'skip_tags_from_url_match', 'Failure in tags_from_url', `The URL will still be sent to ${targetAppName}. The URL was: `+url_to_dl+'. The failed rule:\n'+JSON.stringify(items[i]), '');
                        } else if(error_policy == "fail_silent") {
                            fail_because_of_non_matching_tags_from_url = true;
                        } else if(error_policy == "fail_notify") {
                            fail_because_of_non_matching_tags_from_url = true;
                            notify_error({}, 'fail_tags_from_url_match', 'Error: failure in tags_from_url', `The URL was NOT sent to ${targetAppName}. The URL was: `+url_to_dl+'. The failed rule:\n'+JSON.stringify(items[i]), '');
                        }
                    }
                }
            }
        }
        if(fail_because_of_non_matching_tags_from_url) return;

        if (tag_page_data.hasOwnProperty('show_destination_page')) {
            req_data.show_destination_page = tag_page_data.show_destination_page;
        }
        if (tag_page_data.hasOwnProperty('add_siblings_and_parents')) {
            req_data.add_siblings_and_parents = tag_page_data.add_siblings_and_parents;
        }

        //Send the request to download the URL, except if we are only updating existing files with tags.
        if(api !== "hydrus" || !(action.hasOwnProperty('update_existing_files_with_tags') && action.update_existing_files_with_tags == 'only')) {
            if(api === "hydrus")
            {
                url_xhr.send(JSON.stringify(req_data));
            } else if(api === "hydownloader")
            {
                let hydlReqData = [{
                    'url': url_to_dl,
                    'additional_data': JSON.stringify(req_data)
                }];
                if(action.hasOwnProperty('hydownloader_properties')) {
                  for(const key in action['hydownloader_properties']) {
                    hydlReqData[0][key] = action['hydownloader_properties'][key];
                  }
                }
                url_xhr.send(JSON.stringify(hydlReqData));
            }
        }

        if(api === "hydrus" && (!action.hasOwnProperty('update_existing_files_with_tags') || action.update_existing_files_with_tags != 'no')) {
            fileStatusLookup(api, url_to_dl, credentials.APIURL, credentials.APIKey, credentials.NetworkTimeout,
                            url_file_statuses => {
                                for(var i = 0; i < url_file_statuses.length; i++) {
                                    if(url_file_statuses[i].status == 2) {
                                        if(req_data.hasOwnProperty('service_keys_to_additional_tags')) {
                                            add_tags_to_hash(action, credentials, req_data.service_keys_to_additional_tags, url_file_statuses[i].hash, prefix);
                                        }
                                    }
                                }
                            },
                            status => {
                                if(status != 200) {
                                    notify_error(action, 'urlerror_existing', 'Error while adding URL', `Error while looking up existing files for URL: ${url_to_dl}. HTTP status code: ${status}.`, prefix);
                                }
                            }
            );
        }
}

function add_tags_to_hash(action, credentials, service_keys_to_additional_tags, hash, prefix = '') {
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("POST", credentials.APIURL + '/add_tags/add_tags', true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", credentials.APIKey);
    url_xhr.setRequestHeader("Content-Type", "application/json");

    let req_data = {
        hash: hash,
        service_keys_to_additional_tags: service_keys_to_additional_tags
    };

    url_xhr.onload = (e) => {
        if (url_xhr.status != 200) {
            notify_error(action, 'add_tags_to_hash', 'Error while adding tags to an existing file', `Error while adding tags to a file already in the Hydrus DB (with URL: ${url_to_dl}). HTTP status code: ${status}.`, prefix);
        }
    }
    url_xhr.onerror = (e) => {
        notify_error(action, 'add_tags_to_hash', 'Error while adding tags to an existing file', `Error while adding tags to a file already in the Hydrus DB (with URL: ${url_to_dl}). Network error.`, prefix);
    }
    url_xhr.timeout = credentials.NetworkTimeout;
    url_xhr.ontimeout = (e) => {
        notify_error(action, 'add_tags_to_hash', 'Error while adding tags to an existing file', `Error while adding tags to a file already in the Hydrus DB (with URL: ${url_to_dl}). Network timeout.`, prefix);
    }

    url_xhr.send(JSON.stringify(req_data));
}

function get_selection_links_internal(image_mode, callback, filter) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError);
        } //fuck you, firefox
        chrome.tabs.sendMessage(tabs[0].id, {
            what: "getSelection"
        }, function(response) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }
            var url = response.url;
            var pathname = new URL(url).pathname;
            url = url.substring(0, url.lastIndexOf(pathname));
            if (!url.endsWith("/")) url = url + "/";

            var subject = response.subject;
            var body = response.body;

            var container = document.createElement('div');
            container.innerHTML = response.body;

            var urls = [];
            var extprefix = extension_prefix;
            var uuid_regex = new RegExp("^moz-extension://[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}/");

            if (image_mode) {
                var tmp_urls = [];
                container.querySelectorAll("img").forEach(function(e) {
                    tmp_urls.push(e.src);
                });
                container.querySelectorAll("a").forEach(function(e) {
                    if (isImageURL(e.href)) tmp_urls.push(e.href);
                    [...e.children].forEach(function(elem) {
                        if (elem.tagName == "DIV") {
                            var bkgname = get_div_bkg_image(elem);
                            if (bkgname != "") tmp_urls.push(bkgname);
                        }
                    });
                });
                for (var i = 0; i < tmp_urls.length; i++) {
                    var final_url = tmp_urls[i].replace(extprefix + chrome.runtime.id + "/", url);
                    if (extprefix.startsWith("moz")) final_url = final_url.replace(uuid_regex, url);
                    if (final_url.length > 0 && final_url.indexOf(extprefix) == -1 && final_url.indexOf("_generated_background_page.html") == -1)
                        urls.push(final_url);
                }
            } else {
                container.querySelectorAll("a").forEach(function(e) {
                    var final_url = e.href.replace(extprefix + chrome.runtime.id + "/", url);
                    if (extprefix.startsWith("moz")) final_url = final_url.replace(uuid_regex, url);
                    if (final_url.length > 0 && final_url.indexOf(extprefix) == -1 && final_url.indexOf("_generated_background_page.html") == -1)
                        urls.push(final_url);
                });
            }

            urls = remove_arr_dupes(urls);

            if(filter !== undefined) {
                var filtered_urls = [];
                var re = RegExp(filter);
                for(var i = 0; i < urls.length; i++) {
                    if(re.test(urls[i])) filtered_urls.push(urls[i]);
                }
                urls = filtered_urls;
            }

            callback(urls);
        })
    })
}

function get_selection_links(action, image_mode, callback) {
    if(action.hasOwnProperty('ask_selection_url_filter') && action['ask_selection_url_filter']) {
        customPrompt('URL filter regex:', '', function(result) {
            get_selection_links_internal(image_mode, callback, result);
        });
    } else if(action.hasOwnProperty('selection_url_filter')) {
        get_selection_links_internal(image_mode, callback, action['selection_url_filter']);
    } else get_selection_links_internal(image_mode, callback);
}

function open_links_action(a) {
    var delay = 0;
    if (a.hasOwnProperty('delay')) delay = a['delay'] * 1000;
    get_selection_links(a, false, function(urls) {
        if (urls.length == 0) {
            notify_error(a, 'open_links_fail', 'Open links: no links found', "There were no links found in the selection!");
        } else {
            customConfirm('Are you sure you want to open the following ' + urls.length.toString() + ' URLs in separate tabs?\n' + urls.join('\n'), function(result) {
                if (result) {
                    open_links_with_delay(urls, delay);
                }
            });
        }
    });
}

const copyToClipboard = str => {
  const el = document.createElement('textarea');
  el.value = str;
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  document.body.removeChild(el);
};

function copy_links_action(a) {
    get_selection_links(a, false, function(urls) {
        if (urls.length == 0) {
            notify_error(a, 'copy_links_fail', 'Copy links: no links found', "There were no links found in the selection!");
        } else {
            copyToClipboard(urls.join("\n"));
            if(urls.length != 1) {
                notify_succ(a, "copy_links_succ", "Links copied to clipboard", `${urls.length} links were copied to the clipboard!`, '');
            } else {
                notify_succ(a, "copy_links_succ", "Links copied to clipboard", `1 link was copied to the clipboard!`, '');
            }
        }
    });
}

function download_tabs_filter_action(a, tabs, filterText, action_data) {
    var filter = new RegExp(filterText);
    var filtered_tabs = [];
    var filtered_texts = [];
    let appName = a.hasOwnProperty("api") && a.api === "hydownloader" ? "hydownloader": "Hydrus";
    for (var i = 0; i < tabs.length; i++) {
        if (a['filter_mode'].endsWith('_url')) {
            if (filter.test(tabs[i].url)) {
                filtered_tabs.push(tabs[i]);
                filtered_texts.push(tabs[i].url);
            }
        } else {
            if (filter.test(tabs[i].title)) {
                filtered_tabs.push(tabs[i]);
                filtered_texts.push(tabs[i].title);
            }
        }
    }
    if (filtered_tabs.length == 0) {
        customAlert('No tabs matched the filter!');
    } else {
        if (a['filter_mode'].startsWith('ask_')) {
            var result = customConfirm(`Do you want to proceed with sending the matched tabs to ${appName}?\nThe following ` + filtered_tabs.length.toString() + ' items matched the filter:\n' + filtered_texts.join('\n'),
                function(result) {
                    if (result) download_tabs_action(a, filtered_tabs, action_data);
                });
        } else {
            download_tabs_action(a, filtered_tabs, action_data);
        }
    }
}

function download_tabs_action(a, tabs, action_data) {
    if (tabs.length == 0) {
        customAlert('There are no tabs to download!');
        return;
    }
    let appName = a.hasOwnProperty("api") && a.api === "hydownloader" ? "hydownloader": "Hydrus";
    var middleClick = action_data.hasOwnProperty('middleClick') && action_data['middleClick'];
    get_tag_page_data_as_needed(a, function(tag_page_data) {
        if (tag_page_data === null) return null;
        var close_tabs = (a.hasOwnProperty('close_tabs') && (a['close_tabs'] == 'always' || (a['close_tabs'] == 'auto' && middleClick))) || (!a.hasOwnProperty('close_tabs') && middleClick);
        var urls = [];
        var titles = [];
        for (var i = 0; i < tabs.length; i++) {
            urls.push(tabs[i].url);
            titles.push(tabs[i].title);
        }
        var delay = 0;
        if (a.hasOwnProperty('delay')) delay = Number(a['delay']) * 1000;
        if (delay > 0 && urls.length > 1) increaseQueueJobCount(urls.length - 1);
        for (var j = 0; j < urls.length; j++) {
            if (delay > 0 && j > 0) {
                function outer(k, url, tag_page_data, a, title) {
                    setTimeout(function() {
                        download_url(url, tag_page_data, a, '', {
                            tabTitle: title,
                            tabUrl: url
                        });
                        decreaseQueueJobCount(1);
                    }, delay * k);
                }
                outer(j, urls[j], tag_page_data, a, titles[j]);
            } else {
                download_url(urls[j], tag_page_data, a, '', {
                    tabTitle: titles[j],
                    tabUrl: urls[j]
                });
            }
            if (close_tabs) chrome.tabs.remove(tabs[j].id, function() {});
        }
        if (tabs.length == 1) {
            notify_succ(a, "tabsdownloaded", `Tabs sent to ${appName}`, `1 tab was sent to ${appName}!`, '');
        } else {
            if (delay == 0) {
                notify_succ(a, "tabsdownloaded", `Tabs sent to ${appName}`, tabs.length.toString() + ` tabs were sent to ${appName}!`, '');
            } else {
                notify_succ(a, "tabsdownloaded", `Tabs being sent to ${appName} (with delay)`, tabs.length.toString() + ` tabs are being sent to ${appName} (with delay)!`, '');
            }
        }
    });
}

function get_tag_page_data_as_needed_chrome_only(a, TagInputSeparator, AlwaysAddTags, DefaultPage) {
    var res = {};
    var service_names_to_tags = {};
    if (a.hasOwnProperty('tags')) service_names_to_tags = a.tags;
    if (a.hasOwnProperty('ask_tags')) {
        for (var i = 0; i < a['ask_tags'].length; i++) {
            var services = a['ask_tags'][i].join(", ");
            const default_str = a.hasOwnProperty('ask_tags_defaults') ? a['ask_tags_defaults'][i] : '';
            var msg = `Tags separated by '${TagInputSeparator}' for service${a['ask_tags'][i].length < 2 ? "" : "s"} ${services}:`;
            var res_ = window.prompt(msg, default_str);
            if (res_ !== null && res_ !== undefined) {
                var tags = res_.split(TagInputSeparator);
                for (var j = 0; j < a['ask_tags'][i].length; j++) {
                    if (!service_names_to_tags.hasOwnProperty(a['ask_tags'][i][j])) service_names_to_tags[a['ask_tags'][i][j]] = [];
                    for (var k = 0; k < tags.length; k++) {
                        service_names_to_tags[a['ask_tags'][i][j]].push(tags[k].trim());
                    }
                }
            } else {
                return null;
            };
        }
    }
    var always_add_tags = AlwaysAddTags.split(TagInputSeparator);
    if (always_add_tags.length > 0 && always_add_tags.length % 2 == 0) {
        for (var i = 0; i < always_add_tags.length; i++) {
            if (!service_names_to_tags.hasOwnProperty(always_add_tags[i])) service_names_to_tags[always_add_tags[i]] = [];
            service_names_to_tags[always_add_tags[i]].push(always_add_tags[i + 1]);
            i++;
        }
    }
    if (a.hasOwnProperty('inline_tags')) {
        for (var tservice in service_names_to_tags) {
            if (service_names_to_tags.hasOwnProperty(tservice) && Array.isArray(service_names_to_tags[tservice])) {
                for (var j = 0; j < a['inline_tags'].length; j++) service_names_to_tags[tservice].push(a['inline_tags'][j]);
            }
        }
    }
    res.service_names_to_tags = service_names_to_tags;
    if (a.hasOwnProperty('target_page')) {
        if (a.target_page == "new") {
            res.destination_page_name = "HC-" + get_random_id(false);
        } else if (a.target_page == "ask") {
            var default_prompt_val = '';
            if (a.hasOwnProperty('target_page_name')) default_prompt_val = a.target_page_name;
            var res_ = window.prompt('Destination page:', default_prompt_val);
            if (res_ !== null && res_ !== undefined) {
                res.destination_page_name = res_;
            } else {
                return null;
            }
        } else if (a.target_page == "name") {
            res.destination_page_name = a.target_page_name;
        }
    } else if (DefaultPage != "") {
        res.destination_page_name = DefaultPage;
    }
    if (a.hasOwnProperty('show_destination_page')) res.show_destination_page = a.show_destination_page;
    if (a.hasOwnProperty('add_siblings_and_parents')) res.add_siblings_and_parents = a.add_siblings_and_parents;
    return res;
}

function get_tag_page_data_as_needed(a, callback) {
    hc_storage_get({
        TagInputSeparator: DEFAULT_TAG_INPUT_SEPARATOR,
        AlwaysAddTags: DEFAULT_ALWAYS_ADD_TAGS,
        DefaultPage: DEFAULT_DEFAULT_PAGE,
        AllowInlineTags: DEFAULT_ALLOW_INLINE_TAGS
    }, function(opts) {
        if (!opts.AllowInlineTags) a.inline_tags = [];
        if (true) {//re-enable once vivaldi fixes this bug: extension_prefix.startsWith('moz')) {
            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError);
            } //fuck you, firefox
            chrome.tabs.query({
                active: true,
                currentWindow: true
            }, function(tabs) {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError);
                } //fuck you, firefox
                chrome.tabs.sendMessage(tabs[0].id, {
                    what: "getTagPageData",
                    TagInputSeparator: opts.TagInputSeparator,
                    AlwaysAddTags: opts.AlwaysAddTags,
                    DefaultPage: opts.DefaultPage,
                    action: a
                }, function(response) {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                    callback(response.res);
                });
            });
        } else {
            callback(get_tag_page_data_as_needed_chrome_only(a, opts.TagInputSeparator, opts.AlwaysAddTags, opts.DefaultPage));
        }
    });
}

function repeat_item(item, n) {
    var res = [];
    for (var i = 0; i < n; i++) res.push(item);
    return res;
}

function get_tabs(tab_set, action, action_data, callback)
{
    if(tab_set == 'all')
    {
        chrome.tabs.query({
            currentWindow: !(action.hasOwnProperty('all_windows') && action.all_windows == true)
        }, callback);
    } else if(tab_set == 'current')
    {
        if (action_data.hasOwnProperty('tabId')) {
            chrome.tabs.get(action_data.tabId, function(tab) {
                callback([tab])
            });
        } else {
            chrome.tabs.query({
                currentWindow: true,
                active: true
            }, callback);
        }
    } else if(tab_set == 'selected')
    {
        chrome.tabs.query({
            currentWindow: !(action.hasOwnProperty('all_windows') && action.all_windows == true),
            highlighted: true
        }, callback);
    } else if(tab_set == 'left')
    {
         chrome.tabs.query({
            currentWindow: true
        }, function(tabs) {
            var filtered_tabs = [];
            var activeIndex = -1;
            if (action_data.hasOwnProperty('tabId')) {
                for (var i = 0; i < tabs.length; i++) {
                    if (tabs[i].id == action_data.tabId) {
                        activeIndex = tabs[i].index;
                        break;
                    }
                }
            } else {
                for (var i = 0; i < tabs.length; i++) {
                    if (tabs[i].active) {
                        activeIndex = tabs[i].index;
                        break;
                    }
                }
            }
            for (var i = 0; i < tabs.length; i++) {
                if (tabs[i].index < activeIndex) {
                    filtered_tabs.push(tabs[i]);
                }
            }
            callback(filtered_tabs);
        });
    } else if(tab_set == 'right')
    {
        chrome.tabs.query({
            currentWindow: true
        }, function(tabs) {
            var filtered_tabs = [];
            var activeIndex = -1;
            if (action_data.hasOwnProperty('tabId')) {
                for (var i = 0; i < tabs.length; i++) {
                    if (tabs[i].id == action_data.tabId) {
                        activeIndex = tabs[i].index;
                        break;
                    }
                }
            } else {
                for (var i = 0; i < tabs.length; i++) {
                    if (tabs[i].active) {
                        activeIndex = tabs[i].index;
                        break;
                    }
                }
            }
            for (var i = 0; i < tabs.length; i++) {
                if (tabs[i].index > activeIndex) {
                    filtered_tabs.push(tabs[i]);
                }
            }
            callback(filtered_tabs);
        });
    } else
    {
        callback([]);
    }
}

function set_user_agent(action) {
    chrome.tabs.query({
      active: true,
      currentWindow: true
    }, function(tabs) {
    withCurrentClientCredentials(function(items) {
        let user_agent = navigator.userAgent;
        if(action.hasOwnProperty('user_agent')) user_agent = action.user_agent;
        const hydrusDefault = "Mozilla/5.0 (compatible; Hydrus Client)";
        let domain = null;
        if(action.hasOwnProperty('domain')) {
          if(action.domain === 'all') {
            //default, null
          } else if(action.domain === 'current') {
            domain = (new URL(tabs[0].url)).hostname;
          } else {
            domain = action.domain;
          }
        }
        if(user_agent.length === 0) user_agent = hydrusDefault;
        let ua_xhr = new XMLHttpRequest();
        ua_xhr.open("POST", items.APIURL + '/manage_headers/set_headers', true);
        ua_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", items.APIKey);
        ua_xhr.setRequestHeader("Content-Type", "application/json");
        ua_xhr.timeout = items.NetworkTimeout;
        ua_xhr.onload = (e) => {
            if(ua_xhr.status == 200)
            {
                if(user_agent === hydrusDefault) user_agent = "<Hydrus default>";
                const domain_readable = domain === null ? 'all sites (fallback)' : domain;
                notify_succ({}, 'ua_succ', 'User agent updated', 'Hydrus user agent for ' + domain_readable + ' set to: '+user_agent, '');
            } else {
                notify_error({}, 'ua_fail', 'Failed to set user agent', `Error: HTTP status code: ${ua_xhr.status}`, '');
            }
        }
        ua_xhr.onerror = (e) => {
            notify_error({}, 'ua_fail', 'Failed to set user agent', `Error: HTTP status code: ${ua_xhr.status}`, '');
        }
        ua_xhr.ontimeout = (e) => {
            notify_error({}, 'ua_fail', 'Failed to set user agent', 'Error: network timeout', '');
        }
        ua_xhr.send(JSON.stringify({
          "domain": domain,
          "headers": {
            "User-Agent" : {
              "value" : user_agent
            }
          }
        }));
    }, action);
    });
}

function get_urls_from_current_page(action, source_data, callback) {
    chrome.tabs.query({
      active: true,
      currentWindow: true
    }, function(tabs) {
        let tab_url_and_title = {
          'tabUrl': tabs[0].url,
          'tabTitle': tabs[0].title
        };

        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError);
        } //fuck you, firefox

        chrome.tabs.sendMessage(tabs[0].id, {
            what: "urlsFromPageSource",
            regex: action.hasOwnProperty("regex") ? action.regex : ".*"
        }, function(response) {
          callback(response.urls, tab_url_and_title);
        });
    });
}

function get_urls_from_data(action, source_data, callback) {
    var res = [];
    var noCallbackAtEnd = false;
    var highlight_src_on_page = false;

    var tab_url_and_title = {};
    if (source_data.hasOwnProperty('tabUrl')) {
        tab_url_and_title['tabUrl'] = source_data.tabUrl;
    }
    if (source_data.hasOwnProperty('tabTitle')) {
        tab_url_and_title['tabTitle'] = source_data.tabTitle;
    }

    if (action.hasOwnProperty('use_tab_urls') && ["simple_lookup", "iqdb", "saucenao", "iqdb_saucenao", "iqdb3d"].indexOf(action.action) != -1)
    {
        get_tabs(action.use_tab_urls, action, source_data, function(tabs) {
            let urls = [];
            for (let i = 0; i < tabs.length; i++) {
                urls.push(tabs[i].url);
            }
            callback(urls);
        });
        return;
    }

    const actualContexts = getActualContexts(action);
    for (var i = 0; i < actualContexts.length; i++) {
        if (actualContexts[i] == 'inline_link_multiple') {
            if (source_data.hasOwnProperty('urls')) {
                noCallbackAtEnd = true;
                var urls_titles = repeat_item(tab_url_and_title, source_data.urls.length);
                callback(source_data.urls, urls_titles);
            }
            break;
        } else if (actualContexts[i] == 'selection') {
            noCallbackAtEnd = true;
            highlight_src_on_page = true;
            //first arg: if we're sending to hydrus we prefer links in the selection, while for reverse lookup we prefer images
            get_selection_links(action, action['action'] != 'send_to_hydrus', function(links) {
                var urls_titles = repeat_item(tab_url_and_title, links.length);
                callback(links, urls_titles, highlight_src_on_page);
            });
            break;
        } else if (['image', 'audio', 'video'].includes(actualContexts[i])) {
            highlight_src_on_page = true;
            if (action['action'] == 'send_to_hydrus' && (!action.hasOwnProperty('force_media_src') || !action.force_media_src)) {
                if (source_data.hasOwnProperty('linkUrl')) {
                    res.push(source_data.linkUrl);
                    break;
                } else if (source_data.hasOwnProperty('srcUrl')) {
                    res.push(source_data.srcUrl);
                    break;
                }
            } else {
                if (source_data.hasOwnProperty('srcUrl')) {
                    res.push(source_data.srcUrl);
                    break;
                } else if (source_data.hasOwnProperty('linkUrl')) {
                    res.push(source_data.linkUrl);
                    break;
                }
            }
        } else if (actualContexts[i] == 'link' || actualContexts[i] == 'inline_link') {
            if (source_data.hasOwnProperty('linkUrl')) {
                res.push(source_data.linkUrl);
                break;
            }
        } else if (actualContexts[i] == 'page') {
            if (source_data.hasOwnProperty('pageUrl')) {
                res.push(source_data.pageUrl);
                break;
            } else if (source_data.hasOwnProperty('tabUrl')) {
                res.push(source_data.tabUrl);
                break;
            }
        } else if (actualContexts[i] == 'hoverlink') {
            chrome.tabs.query({
                active: true,
                currentWindow: true
            }, function(tabs) {
                highlight_src_on_page = true;

                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError);
                } //fuck you, firefox

                if (tabs[0].hasOwnProperty("url")) tab_url_and_title.tabUrl = tabs[0].url;
                if (tabs[0].hasOwnProperty("title")) tab_url_and_title.tabTitle = tabs[0].title;

                chrome.tabs.sendMessage(tabs[0].id, {
                    what: "getHoveredLink"
                }, function(response) {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                    if (response !== undefined && response.hoveredLink && response.hoveredLink != '') {
                        callback([response.hoveredLink], [tab_url_and_title], highlight_src_on_page);
                    } else {
                        callback([], [], highlight_src_on_page);
                    }
                });
            });
            noCallbackAtEnd = true;
            break;
        } else if (actualContexts[i] == 'hoverimage') {
            chrome.tabs.query({
                active: true,
                currentWindow: true
            }, function(tabs) {
                highlight_src_on_page = true;

                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError);
                } //fuck you, firefox

                if (tabs[0].hasOwnProperty("url")) tab_url_and_title.tabUrl = tabs[0].url;
                if (tabs[0].hasOwnProperty("title")) tab_url_and_title.tabTitle = tabs[0].title;

                chrome.tabs.sendMessage(tabs[0].id, {
                    what: "getHoveredImage"
                }, function(response) {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                    if (response !== undefined && response.hoveredImage && response.hoveredImage != '') {
                        callback([response.hoveredImage], [tab_url_and_title], highlight_src_on_page);
                    } else {
                        callback([], [], highlight_src_on_page);
                    }
                });
            });
            noCallbackAtEnd = true;
            break;
        }
    }

    if (!noCallbackAtEnd) {
        var urls_titles = repeat_item(tab_url_and_title, res.length);
        callback(res, urls_titles, highlight_src_on_page);
    }
}

function start_philomena_search(tabid, url) {
    chrome.tabs.onUpdated.addListener(function(tabUpdatedId, changeInfo, tabUpdated) {
        if (tabUpdatedId == tabid && changeInfo.status && changeInfo.status == 'complete') {
            chrome.tabs.sendMessage(tabid, {
                what: "doPhilomenaSearch",
                url: url
            });
            chrome.tabs.onUpdated.removeListener(arguments.callee);
        }
    });
}

function start_kheina_search(tabid, url) {
    chrome.tabs.onUpdated.addListener(function(tabUpdatedId, changeInfo, tabUpdated) {
        if (tabUpdatedId == tabid && changeInfo.status && changeInfo.status == 'complete') {
            chrome.tabs.sendMessage(tabid, {
                what: "doKheinaSearch",
                url: url
            });
            chrome.tabs.onUpdated.removeListener(arguments.callee);
        }
    });
}

var lookup_site_to_url_map = {
    iqdb: "http://iqdb.org/?url=%TARGET_URL%",
    iqdb3d: "http://3d.iqdb.org/?url=%TARGET_URL%",
    saucenao: "http://saucenao.com/search.php?db=999&url=%TARGET_URL%",
    tineye: "http://tineye.com/search/?url=%TARGET_URL%",
    google: "http://www.google.com/searchbyimage?image_url=%TARGET_URL%",
    yandex: "https://yandex.com/images/search?source=collections&&url=%TARGET_URL%&rpt=imageview",
    tracedotmoe: "https://trace.moe/?url=%TARGET_URL%",
    ascii2d: "https://ascii2d.net/search/url/%TARGET_URL%",
    derpi: "https://derpibooru.org/search/reverse?url=%TARGET_URL%",
    fuzzysearch: "https://fuzzysearch.net/#url=%TARGET_URL%",
    furbooru: "https://furbooru.org/search/reverse?url=%TARGET_URL%",
    ponybooru: "https://ponybooru.org/search/reverse?url=%TARGET_URL%"
}

function simple_lookup_single_url_with_delay(url_template, url, target, delay)
{
    if(delay == 0) {
        simple_lookup_single_url(url_template, url, target);
    } else {
        setTimeout(function() {
            simple_lookup_single_url(url_template, url, target);
            decreaseQueueJobCount(1);
        }, delay);
    }
}

function simple_lookup_single_url(url_template, url, target) {
    if(url_template == "twibooru") {
        var final_url = "https://twibooru.org/search/reverse";
    } else if (url_template == "kheina") {
        var final_url = "https://kheina.com";
    } else {
        var final_url = replaceAll(url_template, '%TARGET_URL%', encodeURIComponent(url));
    }

    chrome.tabs.query({
        currentWindow: true,
        active: true
    }, function(tabs) {
        if (target == "current_tab") {
            chrome.tabs.update(tabs[0].id, {
                url: final_url
            }, function(tab) {
                if(url_template == "twibooru") start_philomena_search(tab.id, url);
                if(url_template == "kheina") start_kheina_search(tab.id, url);
            });
        } else {
            chrome.tabs.create({
                url: final_url,
                active: target != "background_tab",
                openerTabId: tabs[0].id
            }, function(tab) {
                if(url_template == "twibooru") start_philomena_search(tab.id, url);
                if(url_template == "kheina") start_kheina_search(tab.id, url);
            });
        }
    });
}

function simple_lookup_action(action, urls) {
    if (urls.length == 0) {
        notify_error(action, 'simple_lookup_fail', 'Simple lookup: no links found', "There were no links found in the selection!");
        return;
    }
    var target = 'background_tab';
    if (action.hasOwnProperty('target')) target = action.target;
    if (urls.length > 1 || action.sites.length > 1 || (action.sites.includes("custom") && action.urls.length > 1)) target = 'background_tab';
    var delay = 0;
    if (action.hasOwnProperty('delay')) delay = Number(action['delay']) * 1000;
    if (delay > 0 && urls.length > 1) increaseQueueJobCount(urls.length - 1);
    for (var k = 0; k < urls.length; k++) {
        for (var i = 0; i < action.sites.length; i++) {
            if (action.sites[i] == "twibooru") {
                simple_lookup_single_url_with_delay("twibooru", urls[k], target, k*delay);
            }
            else if (action.sites[i] == "kheina") {
                simple_lookup_single_url_with_delay("kheina", urls[k], target, k*delay);
            }
            else if (action.sites[i] != "custom") {
                simple_lookup_single_url_with_delay(lookup_site_to_url_map[action.sites[i]], urls[k], target, k*delay);
            } else {
                for (var j = 0; j < action['urls'].length; j++) {
                    simple_lookup_single_url_with_delay(action['urls'][j], urls[k], target, k*delay);
                }
            }
        }
    }
}

function highlight_url_on_page(url) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError);
        } //fuck you, firefox
        chrome.tabs.sendMessage(tabs[0].id, {
            what: "highlightURL",
            url: url
        });
    });
}

function send_to_hydrus_action(action, urls, tab_urls_and_titles, highlight_src_on_page) {
    var highlight_src_on_page = highlight_src_on_page || false;
    let appName = action.hasOwnProperty("api") && action.api === "hydownloader" ? "hydownloader": "Hydrus";
    if (urls.length == 0) {
        notify_error(action, 'no_urls_to_send', 'No URLs to send', `There were no URLs found to send to ${appName}!`);
        return;
    }
    get_tag_page_data_as_needed(action, function(tag_page_data) {
        if (tag_page_data === null) return null;
        if (urls.length == 1) {
            download_url(urls[0], tag_page_data, action, '', tab_urls_and_titles.length == 0 ? {} : tab_urls_and_titles[0], highlight_src_on_page);
            if(!action.hasOwnProperty('associate_with_hashes')) notify_succ(action, 'url_sent', `URL sent to ${appName}`, urls[0]);
        } else {
            customConfirm('Are you sure you want to send the following ' + urls.length.toString() + ` URLs to ${appName}?\n` + urls.join('\n'), function(result) {
                if (result) {
                    var delay = 0;
                    if (action.hasOwnProperty('delay')) delay = Number(action['delay']) * 1000;
                    if (delay > 0 && urls.length > 1) increaseQueueJobCount(urls.length - 1);
                    for (var j = 0; j < urls.length; j++) {
                        if (delay > 0 && j > 0) {
                            function outer(k, url, tag_page_data, action, tab_url_and_title) {
                                setTimeout(function() {
                                    download_url(url, tag_page_data, action, '', tab_url_and_title, highlight_src_on_page);
                                    decreaseQueueJobCount(1);
                                }, delay * k);
                            }
                            outer(j, urls[j], tag_page_data, action, tab_urls_and_titles.length < j + 1 ? {} : tab_urls_and_titles[j]);
                        } else {
                            download_url(urls[j], tag_page_data, action, '', tab_urls_and_titles.length < j + 1 ? {} : tab_urls_and_titles[j], highlight_src_on_page);
                        }
                    }
                    if (delay == 0) {
                        notify_succ(action, 'urls_sent', `URLs sent to ${appName}`, urls.length.toString() + ` URLs were sent to ${appName}.`);
                    } else {
                        notify_succ(action, 'urls_sent', `URLs being sent to ${appName} (with delay)`, urls.length.toString() + ` URLs are being sent to ${appName} (with delay).`);
                    }
                }
            });
        }
    });
}

function create_reverse_lookup_config(action, iqdb3d, callback) {
    hc_storage_get({
        IQDBSendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
        IQDBSendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
        IQDBSimilarity: DEFAULT_IQDB_SIMILARITY,
        IQDB3SendOriginalAlways: DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
        IQDB3SendOriginalNoResult: DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
        IQDB3Similarity: DEFAULT_IQDB3_SIMILARITY,
        SauceNaoSendOriginalAlways: DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS,
        SauceNaoSendOriginalNoResult: DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT,
        SauceNaoSimilarity: DEFAULT_SAUCENAO_SIMILARITY,
        LookupNetworkTimeout: DEFAULT_LOOKUP_NETWORK_TIMEOUT
    }, function(items) {
        var lookup_config = {
            IQDBSendOriginalAlways: iqdb3d ? items.IQDB3SendOriginalAlways : items.IQDBSendOriginalAlways,
            IQDBSendOriginalNoResult: iqdb3d ? items.IQDB3SendOriginalNoResult : items.IQDBSendOriginalNoResult,
            IQDBSimilarity: iqdb3d ? items.IQDB3Similarity : items.IQDBSimilarity,
            IQDBRegexFilters: [],
            SauceNaoRegexFilters: [],
            SauceNaoSendOriginalAlways: items.SauceNaoSendOriginalAlways,
            SauceNaoSendOriginalNoResult: items.SauceNaoSendOriginalNoResult,
            SauceNaoSimilarity: items.SauceNaoSimilarity,
            NetworkTimeout: items.NetworkTimeout
        };
        if (action.hasOwnProperty('similarity')) {
            lookup_config.IQDBSimilarity = action.similarity;
            lookup_config.SauceNaoSimilarity = action.similarity;
        }
        if (action.hasOwnProperty('regex_filters')) {
            lookup_config.IQDBRegexFilters = action.regex_filters;
            lookup_config.SauceNaoRegexFilters = action.regex_filters;
        }
        if (action.hasOwnProperty('send_original')) {
            lookup_config.IQDBSendOriginalAlways = action.send_original == 'always';
            lookup_config.IQDBSendOriginalNoResult = action.send_original != 'never';
            lookup_config.SauceNaoSendOriginalAlways = action.send_original == 'always';
            lookup_config.SauceNaoSendOriginalNoResult = action.send_original != 'never';
        }
        if (action.hasOwnProperty('iqdb_similarity')) {
            lookup_config.IQDBSimilarity = action.iqdb_similarity;
        }
        if (action.hasOwnProperty('saucenao_similarity')) {
            lookup_config.SauceNaoSimilarity = action.saucenao_similarity;
        }
        if (action.hasOwnProperty('iqdb_regex_filters')) {
            lookup_config.IQDBRegexFilters = action.iqdb_regex_filters;
        }
        if (action.hasOwnProperty('saucenao_regex_filters')) {
            lookup_config.SauceNaoRegexFilters = action.saucenao_regex_filters;
        }
        callback(lookup_config);
    });
}

function open_links_with_delay(urls, delay) {
    if (delay > 0 && urls.length > 1) increaseQueueJobCount(urls.length - 1);
    for (var j = 0; j < urls.length; j++) {
        if (delay > 0 && j > 0) {
            function outer(k, url) {
                setTimeout(function() {
                    chrome.tabs.create({
                        url: url,
                        active: false
                    });
                    decreaseQueueJobCount(1);
                }, delay * k);
            }
            outer(j, urls[j]);
        } else {
            chrome.tabs.create({
                url: urls[j],
                active: false
            });
        }
    }
}

function exec_lookup_action_with_url_timeouts(action, urls, tab_urls_titles, callback) {
    if (urls.length == 0) {
        notify_error(action, 'no_urls_to_look_up', 'No URLs to look up', 'There were no URLs found to look up!');
        return;
    }
    create_reverse_lookup_config(action, action['action'] == 'iqdb3d', function(lookup_config) {
        get_tag_page_data_as_needed(action, function(tag_page_data) {
            if (tag_page_data === null) return null;
            if (urls.length == 1) {
                callback(action, tag_page_data, lookup_config, urls[0], tab_urls_titles);
            } else {
                customConfirm('Are you sure you want to look up the following ' + urls.length.toString() + ' URLs?\n' + urls.join('\n'), function(result) {
                    if (result) {
                        var delay = 8000;
                        if (action.hasOwnProperty('delay')) delay = Number(action['delay']) * 1000;
                        increaseQueueJobCount(urls.length);
                        for (var i = 0; i < urls.length; i++) {
                            var wrapper = function(action, tag_page_data, lookup_config, url) {
                                setTimeout(function() {
                                    callback(action, tag_page_data, lookup_config, url, tab_urls_titles);
                                    decreaseQueueJobCount(1);
                                }, delay * i);
                            }
                            wrapper(action, tag_page_data, lookup_config, urls[i]);
                        }
                    }
                });
            }
        });
    });
}

function iqdb_action(action, tag_page_data, lookup_config, url, tab_urls_titles) {
    iqdb_lookup(url, false, action, lookup_config, tag_page_data, '', false, tab_urls_titles, function(res) {});
}

function iqdb3d_action(action, tag_page_data, lookup_config, url, tab_urls_titles) {
    iqdb_lookup(url, true, action, lookup_config, tag_page_data, '', false, tab_urls_titles, function(res) {});
}

function saucenao_action(action, tag_page_data, lookup_config, url, tab_urls_titles) {
    saucenao_lookup(url, action, lookup_config, tag_page_data, '', false, tab_urls_titles, function(res) {});
}

function iqdb_saucenao_action(action, tag_page_data, lookup_config, url, tab_urls_titles) {
    if (action['lookup_mode'] == 'iqdb_saucenao') {
        iqdb_lookup(url, false, action, lookup_config, tag_page_data, 'iqdb_', true, tab_urls_titles, function(res) {
            if (!res) saucenao_lookup(url, action, lookup_config, tag_page_data, 'saucenao_', false, tab_urls_titles, function(res) {});
        });
    } else {
        saucenao_lookup(url, action, lookup_config, tag_page_data, 'saucenao_', true, tab_urls_titles, function(res) {
            if (!res || action['lookup_mode'] == 'both') iqdb_lookup(url, false, action, lookup_config, tag_page_data, 'iqdb_', false, tab_urls_titles, function(res) {});
        });
    }
}

function download_or_send_cookies(mode, menuData, action_data, url_or_domain, autosend_callback) {
    hc_storage_get({
        AutoCookiesKeepSessionCookies: DEFAULT_AUTOCOOKIES_KEEP_SESSION_COOKIES,
        CookieBlacklist: DEFAULT_COOKIE_BLACKLIST,
        CookieWhitelist: DEFAULT_COOKIE_WHITELIST,
        AutoCookiesNotify: DEFAULT_AUTOCOOKIES_NOTIFY,
        ContainerTabSupport: DEFAULT_CONTAINER_TAB_SUPPORT
    }, function(items) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        var open_page = (mode == 'all' || mode == 'current') && ((action_data.hasOwnProperty('middleClick') && action_data['middleClick']) || (menuData.hasOwnProperty('display_only') && menuData.display_only)) && !extension_prefix.startsWith("moz");
        var activeTab = tabs[0];
        var filter = {};
        if (mode == 'autocookies') {
            filter = {
                'domain': url_or_domain
            };
        } else if (mode == 'preemptive') {
            filter = {
                'url': url_or_domain
            };
        } else if (mode != 'all' && mode != 'send_all' && !activeTab.hasOwnProperty('url')) {
            return;
        } else if (mode != 'all' && mode != 'send_all') {
            filter = {
                'url': activeTab.url
            };
        }

        let blacklist = items.CookieBlacklist.split("\n");
        let blacklist_final = {};
        if(!(menuData.hasOwnProperty('ignore_cookie_blacklist') && menuData.ignore_cookie_blacklist)) {
            for(var i = 0; i < blacklist.length; i++) {
                let blacklist_entry = blacklist[i].trim().split(' ');
                if(blacklist_entry.length > 0) {
                    let domain = blacklist_entry[0].trim();
                    if(domain.length > 0) {
                        for(var j = 1; j < blacklist_entry.length; j++) {
                            let cookie_name = blacklist_entry[j].trim();
                            if(cookie_name.length > 0) {
                                if(!blacklist_final.hasOwnProperty(cookie_name)) {
                                    blacklist_final[cookie_name] = [];
                                }
                                blacklist_final[cookie_name].push(domain);
                            }
                        }
                    }
                }
            }
        }

        let whitelist = items.CookieWhitelist.split("\n");
        let whitelist_final = {};
        if(!(menuData.hasOwnProperty('ignore_cookie_whitelist') && menuData.ignore_cookie_whitelist)) {
            for(var i = 0; i < whitelist.length; i++) {
                let whitelist_entry = whitelist[i].trim().split(' ');
                if(whitelist_entry.length > 0) {
                    let domain = whitelist_entry[0].trim();
                    if(domain.length > 0) {
                        if(!whitelist_final.hasOwnProperty(domain)) {
                            whitelist_final[domain] = [];
                        }
                        for(var j = 1; j < whitelist_entry.length; j++) {
                            let cookie_name = whitelist_entry[j].trim();
                            if(cookie_name.length > 0) {
                                whitelist_final[domain].push(cookie_name);
                            }
                        }
                    }
                }
            }
        }

        let cookies_callback = function(cookies) {

            var allcookies = '# Netscape HTTP Cookie File\n\n';
            var allcookies_array = [];
            for (var idx in cookies) {
                var cookie = cookies[idx];

                let blacklisted = false;
                if(blacklist_final.hasOwnProperty(cookie.name)) {
                    for(var k = 0; k < blacklist_final[cookie.name].length; k++) {
                        if(blacklist_final[cookie.name][k] === "." || cookie.domain == blacklist_final[cookie.name][k] || cookie.domain.endsWith("."+blacklist_final[cookie.name][k])) {
                            blacklisted = true;
                            break;
                        }
                    }
                }
                if(blacklisted) continue;

                let whitelist_ok = true;
                for(var domain in whitelist_final) {
                    if(domain == "." || cookie.domain == domain || cookie.domain.endsWith("."+domain)) {
                        whitelist_ok = false;
                        for(var k = 0; k < whitelist_final[domain].length; k++) {
                            if(whitelist_final[domain][k] == cookie.name) {
                                whitelist_ok = true;
                                break;
                            }
                        }
                    }
                }
                if(!whitelist_ok) continue;

                var text = cookie.domain + "\t";
                text += (!cookie.hostOnly).toString().toUpperCase() + "\t";
                text += cookie.path + "\t";
                text += cookie.secure.toString().toUpperCase() + "\t";
                expiration_date = cookie.expirationDate ? Math.round(cookie.expirationDate) : "0";
                if ((mode != 'autocookies' && !menuData.hasOwnProperty('keep_session_cookies') || menuData['keep_session_cookies'] == true) || (mode == 'autocookies' && items.AutoCookiesKeepSessionCookies)) {
                    if (expiration_date == "0" || expiration_date == "-1" || expiration_date == "") {
                        //set expiration of session cookies one year in the future
                        expiration_date = Math.round(new Date().getTime() / 1000) + 365 * 24 * 60 * 60;
                    }
                }
                text += expiration_date + "\t";
                text += cookie.name + "\t";
                text += cookie.value + "\n";
                allcookies += text;
                if(mode == 'send' || mode == 'send_all' || mode == 'autocookies' || mode == 'preemptive') {
                    allcookies_array.push([cookie.name, cookie.value, cookie.domain, cookie.path, Number(expiration_date)]);
                }
            }

            if (chrome.runtime.lastError) {
                console.log(chrome.runtime.lastError.message);
            }

            if (mode == 'send' || mode == 'send_all' || mode == 'autocookies' || mode == 'preemptive') {
                send_cookies(menuData, allcookies_array, autosend_callback);
            } else if (open_page) {
                chrome.tabs.create({
                    url: "data:text/plain;base64," + btoa(allcookies)
                }, function(tab) {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            } else {
                var obj = URL.createObjectURL(new Blob([allcookies], {
                    type: 'text/plain'
                }));
                var conflictAction = 'prompt';
                if (extension_prefix.startsWith('moz')) {
                    conflictAction = 'uniquify';
                }
                chrome.downloads.download({
                    url: obj,
                    filename: 'cookies.txt',
                    conflictAction: conflictAction,
                    saveAs: true
                }, function(dlid) {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            }
        };
        if(extension_prefix.startsWith("moz")) {
            filter.firstPartyDomain = null;
        }
        if(!extension_prefix.startsWith("moz") || !items.ContainerTabSupport)
        {
            chrome.cookies.getAll(filter, cookies_callback);
        } else
        {
            chrome.tabs.query({
                active: true,
                currentWindow: true
            }, (tabs) => {
                filter.storeId = tabs[0].cookieStoreId;
                chrome.cookies.getAll(filter, cookies_callback);
            });
        }
    });
    });
}

function close_known_tabs_action(menuData, tabs, action_data) {
    withCurrentClientCredentials(function(items) {
        let api = "hydrus";
        let aURL = items.APIURL;
        let aKey = items.APIKey;
        if(menuData.hasOwnProperty("api") && menuData.api == "hydownloader")
        {
            api = "hydownloader";
            aURL = items.HyDownloaderURL;
            aKey = items.HyDownloaderAccessKey;
        }
        for(let i = 0; i < tabs.length; ++i) {
            if(tabs[i].hasOwnProperty('url')) {
                let wrapper = function(tabUrl, tabId) {
                fileStatusLookup(api, tabUrl, aURL, aKey, items.NetworkTimeout, function(response) {
                    let dbStatus = extractDatabaseStatus(api, response);
                    let inDB = dbStatus[0];
                    let deleted = dbStatus[1];
                    let anchorFound = dbStatus[2];
                    let inHyDownloaderDB = dbStatus[3];
                    let subscribed = dbStatus[4];
                    if(inDB || deleted || anchorFound || inHyDownloaderDB || subscribed) chrome.tabs.remove(tabId, function() {});
                }, function(status) {})
                };
                wrapper(tabs[i].url, tabs[i].id)
            }
        }
    }, menuData);
}

function execute_user_action(action_id, action_data) {
    getMultiItemConfig(function(MenuConfigRaw) {
        var menuConfig = JSON.parse(MenuConfigRaw);
        for (var i = 0; i < menuConfig.length; i++) {
            if (isMenuDisabled(menuConfig[i])) continue;
            var a = menuConfig[i];
            if (action_data.hasOwnProperty('inline_tags')) a.inline_tags = action_data.inline_tags; //Hack to pass tags coming from content scripts
            if (a['id'] == action_id) {
                if (a['action'] == 'open_links') {
                    open_links_action(a);
                } else if(a['action'] == 'copy_links') {
                    copy_links_action(a);
                } else if(a['action'] == 'trigger_shortcut') {
                    for (var ii = 0; ii < menuConfig.length; ii++) {
                        if(!menuConfig[ii].hasOwnProperty('shortcuts')) continue;
                        if(arr_intersection(menuConfig[ii]['shortcuts'],a['target_shortcuts']).length > 0) {
                            execute_user_action(menuConfig[ii]['id'], action_data);
                        }
                    }
                } else if (a['action'] == 'send_to_hydrus') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles, highlight_src_on_page) {
                            send_to_hydrus_action(a_, urls, tab_urls_titles, highlight_src_on_page);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'send_urls_from_current_page') {
                    function wrapper(a_) {
                        get_urls_from_current_page(a_, action_data, function(urls, tab_urls_titles) {
                            send_to_hydrus_action(a_, urls, tab_urls_titles, false);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'simple_lookup') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls) {
                            simple_lookup_action(a_, urls);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'iqdb') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles) {
                            exec_lookup_action_with_url_timeouts(a_, urls, tab_urls_titles, iqdb_action);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'iqdb3d') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles) {
                            exec_lookup_action_with_url_timeouts(a_, urls, tab_urls_titles, iqdb3d_action);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'saucenao') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles) {
                            exec_lookup_action_with_url_timeouts(a_, urls, tab_urls_titles, saucenao_action);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'iqdb_saucenao') {
                    function wrapper(a_) {
                        get_urls_from_data(a_, action_data, function(urls, tab_urls_titles) {
                            exec_lookup_action_with_url_timeouts(a_, urls, tab_urls_titles, iqdb_saucenao_action);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'add_subscription') {
                    function wrapper(menuData) {
                        chrome.tabs.query({
                          active: true,
                          currentWindow: true
                        }, tabs => {
                          withCurrentClientCredentials(function(items) {
                            urlInfoLookup(tabs[0].url, items.PrimaryURL, items.PrimaryKey, items.NetworkTimeout, function(resp) {
                              const hdl = resp["sub_downloader"];
                              if(hdl === "") {
                                notify_error(menuData, 'sub_not_recognized', 'Failed to add subscription!', 'hydownloader does not recognize this page as subscribable!');
                                return;
                              }
                              add_subscription(hdl, resp["sub_keywords"], menuData["properties"]);
                            }, function(status) {});
                          });
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_current_tab') {
                    function wrapper(menuData) {
                        get_tabs('current', menuData, action_data, function(tabs){
                            download_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_all_tabs') {
                    function wrapper(menuData) {
                        get_tabs('all', menuData, action_data, function(tabs) {
                            download_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_tabs_right') {
                    function wrapper(menuData) {
                        get_tabs('right', menuData, action_data, function(tabs) {
                            download_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_tabs_left') {
                    function wrapper(menuData) {
                        get_tabs('left', menuData, action_data, function(tabs) {
                            download_tabs_action(menuData, tabs, action_data)
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_selected_tabs') {
                    function wrapper(menuData) {
                        get_tabs('selected', menuData, action_data, function(tabs) {
                            download_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'send_tabs_url_filter') {
                    function wrapper(menuData) {
                        chrome.tabs.query({
                            currentWindow: !(a.hasOwnProperty('all_windows') && a.all_windows == true)
                        }, function(tabs) {
                            var filtered_tabs = [];
                            if (menuData['filter_mode'].startsWith('ask_')) {
                                if (menuData['filter_mode'] == 'ask_url') {
                                    customPrompt('URL filter regex:', '', function(result) {
                                        download_tabs_filter_action(menuData, tabs, result, action_data);
                                    });
                                } else if (menuData['filter_mode'] == 'ask_title') {
                                    customPrompt('Title filter regex:', '', function(result) {
                                        download_tabs_filter_action(menuData, tabs, result, action_data);
                                    });
                                }
                            } else download_tabs_filter_action(menuData, tabs, menuData['filter_regex'], action_data);
                        });
                    };
                    wrapper(menuConfig[i]);
                } else if (a['action'] == 'switch_client') {
                    if(!a.hasOwnProperty('api') || a.api === "hydrus")
                    {
                        function wrapper(menuData) {
                            setCurrentClient(menuData['client_id'], function() {
                                chrome.runtime.sendMessage({
                                    'what': 'updateClient',
                                    'clientID': menuData['client_id']
                                });
                                notify_succ({}, 'client_changed', 'Default client changed', 'Default client changed to ' + menuData['client_id']);
                            });
                        };
                        wrapper(a);
                    } else if(a.api === "hydownloader")
                    {
                        function wrapper(menuData) {
                            setCurrentInstance(menuData['client_id'], function() {
                                chrome.runtime.sendMessage({
                                    'what': 'updateInstance',
                                    'instanceID': menuData['client_id']
                                });
                                notify_succ({}, 'instance_changed', 'Default instance changed', 'Default hydownloader instance changed to ' + menuData['client_id']);
                            });
                        };
                        wrapper(a);
                    }
                } else if (a['action'] == 'close_known_tabs') {
                    function wrapper(menuData) {
                        chrome.tabs.query({
                            currentWindow: !(a.hasOwnProperty('all_windows') && a.all_windows == true)
                        }, function(tabs) {
                            close_known_tabs_action(menuData, tabs, action_data);
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'set_user_agent') {
                    function wrapper(menuData) {
                        set_user_agent(menuData);
                    };
                    wrapper(a);
                } else if (a['action'] == 'toggle_inline_link_lookup') {
                    function wrapper(menuData) {
                        let filter = {};
                        if(!menuData.hasOwnProperty('everywhere') || !menuData.everywhere) {
                            filter = {
                                active: true,
                                currentWindow: true
                            }
                        }
                        chrome.tabs.query(filter, tabs => {
                            if (chrome.runtime.lastError) {
                                console.log(chrome.runtime.lastError);
                            } //fuck you, firefox
                            for(var i = 0; i < tabs.length; i++) {
                                chrome.tabs.sendMessage(tabs[i].id, {
                                    what: "toggleInlineLookup"
                                });
                            }
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'refresh_inline_link_lookup') {
                    function wrapper(menuData) {
                        let filter = {};
                        if(!menuData.hasOwnProperty('everywhere') || !menuData.everywhere) {
                            filter = {
                                active: true,
                                currentWindow: true
                            }
                        }
                        chrome.tabs.query(filter, tabs => {
                            if (chrome.runtime.lastError) {
                                console.log(chrome.runtime.lastError);
                            } //fuck you, firefox
                            for(var i = 0; i < tabs.length; i++) {
                                chrome.tabs.sendMessage(tabs[i].id, {
                                    what: "refreshInlineLookup"
                                });
                            }
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'restore_rightclick') {
                    function wrapper(menuData) {
                        let filter = {
                          active: true,
                          currentWindow: true
                        }
                        chrome.tabs.query(filter, tabs => {
                            if (chrome.runtime.lastError) {
                                console.log(chrome.runtime.lastError);
                            } //fuck you, firefox
                            chrome.tabs.sendMessage(tabs[0].id, {
                                what: "restoreRightClick"
                            });
                        });
                    };
                    wrapper(a);
                } else if (a['action'] == 'get_all_cookies') {
                    function wrapper(menuData) {
                        download_or_send_cookies('all', menuData, action_data);
                    };
                    wrapper(a);
                } else if (a['action'] == 'get_current_cookies') {
                    function wrapper(menuData) {
                        download_or_send_cookies('current', menuData, action_data);
                    };
                    wrapper(a);
                } else if (a['action'] == 'send_current_cookies') {
                    function wrapper(menuData) {
                        download_or_send_cookies('send', menuData, action_data);
                    };
                    wrapper(a);
                } else if (a['action'] == 'send_all_cookies') {
                    function wrapper(menuData) {
                        download_or_send_cookies('send_all', menuData, action_data);
                    };
                    wrapper(a);
                } else if (a['action'] == 'send_autocookies') {
                    check_autosend_cookies(true);
                }
            }
        }
    });
}

let autoCookiesFailed = false;

var check_autosend_cookies = function(force = false) {
    hc_storage_get({
        AutoCookies: DEFAULT_AUTOCOOKIES,
        AutoCookiesLastTime: 0,
        AutoCookiesDomains: DEFAULT_AUTOCOOKIES_DOMAINS,
        AutoCookiesDays: DEFAULT_AUTOCOOKIES_DAYS,
        AutoCookiesNotify: DEFAULT_AUTOCOOKIES_NOTIFY,
        AutoCookiesShutupAfterFailure: DEFAULT_AUTOCOOKIES_SHUTUP,
        PrimaryAPI: DEFAULT_PRIMARY_API
    }, function(items) {
        if(items.AutoCookies || force) {
            var currTime = (+new Date());
            if(force || currTime-items.AutoCookiesLastTime >= items.AutoCookiesDays * 86400 * 1000) {
                let urls = items.AutoCookiesDomains.split("\n");
                let final_urls = [];
                for(var i = 0; i < urls.length; ++i) {
                    if(urls[i].trim().length > 0) {
                        final_urls.push(urls[i].trim());
                    }
                }
                autoCookieCounter = final_urls.length;
                autoCookieOK = true;
                for(var i = 0; i < final_urls.length; ++i) {
                    download_or_send_cookies('autocookies', {'api': items.PrimaryAPI}, {}, final_urls[i].trim(), function(succ) {
                        autoCookieCounter = autoCookieCounter - 1;
                        autoCookieOK = autoCookieOK && succ;
                        if(autoCookieCounter == 0) {
                            if(autoCookieOK) {
                                if(!force) {
                                    autoCookiesFailed = false;
                                    hc_storage_set({
                                        AutoCookiesLastTime: currTime
                                    });
                                }
                                if(items.AutoCookiesNotify) {
                                    let targetAppName = items.PrimaryAPI === "hydownloader" ? "hydownloader" : "Hydrus";
                                    if(!force) {
                                        notify_succ({notify: 'always'}, 'autocookie_succ', `Cookies sent to ${targetAppName}`, `Cookies were automatically sent to ${targetAppName} according to schedule.`, '');
                                    } else {
                                        notify_succ({notify: 'always'}, 'autocookie_succ', `Cookies sent to ${targetAppName}`, `Cookies were sent to ${targetAppName} by manually triggering the automatic cookie sender.`, '');
                                    }
                                }
                            } else {
                                if(!autoCookiesFailed)
                                {
                                    let errorMsg = 'Failed to automatically send cookies to Hydrus. Is Hydrus running and are the necessary API permissions enabled?';
                                    if(items.PrimaryAPI === "hydownloader") {
                                        errorMsg = 'Failed to automatically send cookies to hydownloader. Is hydownloader running?'
                                    }
                                    if(!force) autoCookiesFailed = true;
                                    if(!items.AutoCookiesShutupAfterFailure) notify_error({notify: 'always'}, 'autocookie_fail', 'Failed to send cookies', errorMsg, '');
                                }
                            }
                        }
                    });
                }
            }
        }
    });
}

check_autosend_cookies();
setInterval(check_autosend_cookies, 1000 * 5 * 60);
