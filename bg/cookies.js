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

// Cookie export (cookies.txt), sending cookies to Hydrus/hydownloader, and the scheduled automatic cookie sync.
// Part of the MV3 service worker (native ES module, no build step).

import {
    DEFAULT_AUTOCOOKIES,
    DEFAULT_AUTOCOOKIES_DAYS,
    DEFAULT_AUTOCOOKIES_DOMAINS,
    DEFAULT_AUTOCOOKIES_KEEP_SESSION_COOKIES,
    DEFAULT_AUTOCOOKIES_NOTIFY,
    DEFAULT_AUTOCOOKIES_SHUTUP,
    DEFAULT_COOKIE_BLACKLIST,
    DEFAULT_COOKIE_WHITELIST,
    DEFAULT_PRIMARY_API,
    DEFAULT_WARN_CLOUDFLARE_COOKIES,
    FetchXMLHttpRequest,
    apiErrorDetails,
    extension_prefix,
    hc_storage_get,
    hc_storage_set,
    withCurrentClientCredentials,
} from './common.js';
import { notify_error, notify_succ } from './notify.js';

// True when a cookie list contains Cloudflare's clearance cookie. Accepts the
// [name, value, domain, path, expiration] arrays that send_cookies() receives as
// well as chrome.cookies style { name } objects; the name match ignores case.
export function hasCloudflareClearanceCookie(cookies) {
    if (!Array.isArray(cookies)) return false;
    return cookies.some(cookie => {
        let name;
        if (Array.isArray(cookie)) name = cookie[0];
        else if (cookie && typeof cookie === 'object') name = cookie.name;
        return typeof name === 'string' && name.trim().toLowerCase() === 'cf_clearance';
    });
}

export const CLOUDFLARE_COOKIE_TIP = "Note: Cloudflare cf_clearance cookies can still return 403 if Hydrus's User-Agent/TLS conflicts with the site \u2014 see Options or Help for the per-domain User-Agent fix.";

// Text of the "cookies sent" notification. The Cloudflare tip is only added for
// Hydrus (hydownloader does not use Hydrus's User-Agent headers), when enabled
// in the options and when the sent cookies include cf_clearance.
export function cookieSendSuccessMessage(api, targetAppName, cookies, warnCloudflare) {
    const message = `Cookies were successfully sent to ${targetAppName}.`;
    if (api === 'hydrus' && warnCloudflare && hasCloudflareClearanceCookie(cookies)) return message + ' ' + CLOUDFLARE_COOKIE_TIP;
    return message;
}

export function send_cookies(action, cookies, callback) {
    withCurrentClientCredentials(function(items) {
        var ck_xhr = new FetchXMLHttpRequest();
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
                        // Manual sends only (the automatic and preemptive senders pass a callback and never show the tip).
                        if(api === "hydrus" && hasCloudflareClearanceCookie(cookies)) {
                            hc_storage_get({
                                WarnCloudflareCookies: DEFAULT_WARN_CLOUDFLARE_COOKIES
                            }, function(warn_items) {
                                notify_succ(action, 'cookiesend_succ', `Cookies sent to ${targetAppName}`, cookieSendSuccessMessage(api, targetAppName, cookies, warn_items.WarnCloudflareCookies), '');
                            });
                        } else {
                            notify_succ(action, 'cookiesend_succ', `Cookies sent to ${targetAppName}`, cookieSendSuccessMessage(api, targetAppName, cookies, false), '');
                        }
                    } else {
                        callback(true);
                    }
                } else {
                    if(callback === undefined) {
                        notify_error(action, 'cookiesend_fail', `Failed to send cookies to ${targetAppName}`, `Failed to send cookies to ${targetAppName} (status: ${ck_xhr.status}). Is ${targetAppName} running and is the API set up correctly?${apiErrorDetails(ck_xhr)}`, '');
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

export function getCookiesWithFilters(filters, final_callback) {
  let pending = filters.length;
  let results = [];

  filters.forEach(filter => {
    chrome.cookies.getAll(filter, cookies => {
      results = results.concat(cookies);
      if (--pending === 0) {
        final_callback(results);
      }
    });
  });
}

export function download_or_send_cookies(mode, menuData, action_data, urls_or_domains, autosend_callback) {
    hc_storage_get({
        AutoCookiesKeepSessionCookies: DEFAULT_AUTOCOOKIES_KEEP_SESSION_COOKIES,
        CookieBlacklist: DEFAULT_COOKIE_BLACKLIST,
        CookieWhitelist: DEFAULT_COOKIE_WHITELIST,
        AutoCookiesNotify: DEFAULT_AUTOCOOKIES_NOTIFY
    }, function(items) {
    chrome.tabs.query({
        active: true,
        currentWindow: true
    }, function(tabs) {
        var open_page = (mode == 'all' || mode == 'current') && ((action_data.hasOwnProperty('middleClick') && action_data['middleClick']) || (menuData.hasOwnProperty('display_only') && menuData.display_only)) && !extension_prefix.startsWith("moz");
        var activeTab = tabs[0];
        var filters = [];//{partitionKey: {}};
        if (mode == 'autocookies') {
            for(let i = 0; i < urls_or_domains.length; ++i) {
                filters.push({
                    'domain': urls_or_domains[i],
                    partitionKey: {}
                });
            }
        } else if (mode == 'preemptive') {
            for(let i = 0; i < urls_or_domains.length; ++i) {
                filters.push({
                    'url': urls_or_domains[i],
                    partitionKey: {}
                });
            }
        } else if (mode != 'all' && mode != 'send_all' && !activeTab.hasOwnProperty('url')) {
            return;
        } else if (mode != 'all' && mode != 'send_all') {
            filters.push({
                'url': activeTab.url,
                partitionKey: {}
            });
        } else {
            filters.push({partitionKey: {}});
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
            for(i = 0; i < whitelist.length; i++) {
                let whitelist_entry = whitelist[i].trim().split(' ');
                if(whitelist_entry.length > 0) {
                    let domain = whitelist_entry[0].trim();
                    if(domain.length > 0) {
                        if(!whitelist_final.hasOwnProperty(domain)) {
                            whitelist_final[domain] = [];
                        }
                        for(j = 1; j < whitelist_entry.length; j++) {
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
                        for(k = 0; k < whitelist_final[domain].length; k++) {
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
                let expiration_date = cookie.expirationDate ? Math.round(cookie.expirationDate) : "0";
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
                const data = btoa(allcookies);
                const url = `data:text/plain;base64,${data}`;
                var conflictAction = 'prompt';
                chrome.downloads.download({
                    url: url,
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
        getCookiesWithFilters(filters, cookies_callback);
    });
    });
}

export const check_autosend_cookies = function(force = false) {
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
                download_or_send_cookies('autocookies', {'api': items.PrimaryAPI}, {}, final_urls, function(succ) {
                    if(succ) {
                        if(!force) {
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
                        let errorMsg = 'Failed to automatically send cookies to Hydrus. Is Hydrus running and are the necessary API permissions enabled?';
                        if(items.PrimaryAPI === "hydownloader") {
                            errorMsg = 'Failed to automatically send cookies to hydownloader. Is hydownloader running?'
                        }
                        if(!items.AutoCookiesShutupAfterFailure) notify_error({notify: 'always'}, 'autocookie_fail', 'Failed to send cookies', errorMsg, '');
                    }
                });
            }
        }
    });
}

export function ensureCookieAlarm() {
  chrome.alarms.get("hc-cookie-alarm", (cookieAlarm) => {
    if (!cookieAlarm) {
      chrome.alarms.create("hc-cookie-alarm", { periodInMinutes: 5 });
    }
  });
}

export function onCookieAlarm(alarm) {
  if(alarm.name === "hc-cookie-alarm") check_autosend_cookies();
}
