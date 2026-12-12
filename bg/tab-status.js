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

// Toolbar badge, icon title and URL status of the active tab, kept current by the tab listeners.
// Part of the MV3 service worker (native ES module, no build step).

import {
    DEFAULT_BADGE_TITLE,
    DEFAULT_EXTENSION_BADGE_COLOR,
    DEFAULT_PRIMARY_API,
    extractDatabaseStatus,
    fileStatusLookup,
    hc_storage_get,
    is_valid_url_for_lookup,
    urlInfoLookup,
    withCurrentClientCredentials,
} from './common.js';

export function updateBadgeWithURLFileInfo(targetUrl, tabId, badgeTitle) {
    withCurrentClientCredentials(function(items) {
        fileStatusLookup(items.PrimaryAPI, targetUrl, items.PrimaryURL, items.PrimaryKey, items.NetworkTimeout, false, function(response) {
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
                chrome.action.setBadgeText({
                    text: "✓|🗙",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
                chrome.action.setBadgeBackgroundColor({
                    color: "#fdfd96",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            } else if (inDB) {
                badgeTitle = "There are files with the current page URL in the database.\n\n"+badgeTitle;
                chrome.action.setBadgeText({
                    text: "✓",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
                chrome.action.setBadgeBackgroundColor({
                    color: "#77dd77",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            } else if (deleted) {
                badgeTitle = `There are deleted${dupeText} files with the current page URL in the database.\n\n`+badgeTitle;
                chrome.action.setBadgeText({
                    text: "🗙",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
                chrome.action.setBadgeBackgroundColor({
                    color: "#ff6961",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
            } else if (anchorFound) {
                badgeTitle = "The current page URL was not found in the database, but it matches a hydownloader anchor.\n\n"+badgeTitle;
                chrome.action.setBadgeText({
                    text: "⚓",
                    tabId: tabId
                }, function() {
                    if (chrome.runtime.lastError) {
                        console.log(chrome.runtime.lastError.message);
                    }
                });
                chrome.action.setBadgeBackgroundColor({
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
                    chrome.action.setBadgeBackgroundColor({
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
            chrome.action.setTitle({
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

export function updateBadge(tabId, changeInfo, tab) {
    hc_storage_get({
        ExtensionBadgeColor: DEFAULT_EXTENSION_BADGE_COLOR,
        PrimaryAPI: DEFAULT_PRIMARY_API
    }, function(opts) {
        let badgeTitle = DEFAULT_BADGE_TITLE;
        if (is_valid_url_for_lookup(tab.url, false)) {
            withCurrentClientCredentials(function(items) {
                urlInfoLookup(items.PrimaryAPI, tab.url, items.PrimaryURL, items.PrimaryKey, items.NetworkTimeout, false, function(resp) {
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
                    chrome.action.setBadgeText({
                        text: badgeText,
                        tabId: tabId
                    }, function() {
                        if (chrome.runtime.lastError) {
                            console.log(chrome.runtime.lastError.message);
                        }
                    });
                    chrome.action.setBadgeBackgroundColor({
                        color: skipURLFileInfo ? "#77dd77" : "#808080",
                        tabId: tabId
                    }, function() {
                        if (chrome.runtime.lastError) {
                            console.log(chrome.runtime.lastError.message);
                        }
                    });
                    chrome.action.setTitle({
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
            chrome.action.setTitle({
                title: badgeTitle,
                tabId: tabId
            }, function() {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
            });
            chrome.action.setBadgeText({
                text: "???",
                tabId: tabId
            }, function() {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
            });
            chrome.action.setBadgeBackgroundColor({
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

export function onTabActivated(activeInfo) {
    chrome.tabs.get(activeInfo.tabId, function(tab) {
        if(tab) updateBadge(tab.id, {}, tab);
    });
}

export function onTabCreated(tab) {
    if(tab) updateBadge(tab.id, {}, tab);
}

export function onTabUpdated(tabId, changeInfo, tab) {
    if (tab && tab.active) {
        updateBadge(tabId, changeInfo, tab);
    }
}

export function onTabRemoved(tabId, removeInfo) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        if (tabs[0] !== undefined) updateBadge(tabs[0].id, {}, tabs[0]);
    });
}
