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

// Hydrus / hydownloader API helpers: client/instance switching, tag service key mappings, file metadata, tag edits, subscriptions, user agent, primary API switching.
// Part of the MV3 service worker (native ES module, no build step).

import {
    DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT,
    DEFAULT_PRIMARY_API,
    FetchXMLHttpRequest,
    apiErrorDetails,
    format_params,
    hc_storage_get,
    hc_storage_set,
    withCurrentClientCredentials,
} from './common.js';
import { notify_error, notify_succ } from './notify.js';
import { hcBaseDomainForHost } from './page-routing.js';

export function setCurrentClient(curr_id, callback) {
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

export function setCurrentInstance(curr_id, callback) {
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

export function parseServiceKeyMappings(mappings) {
  if(typeof mappings !== 'string') return mappings;
  let split_lines = mappings.split('\n');
  let mapping = {};
  for(let line of split_lines) {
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

export function mapNamesToServiceKeys(obj, mappings) {
  mappings = parseServiceKeyMappings(mappings);
  const newObj = {};
  for(const sname in obj) {
    newObj[keyForService(sname, mappings)] = obj[sname];
  }
  return newObj;
}

export function keyForService(name_str, mappings) {
  mappings = parseServiceKeyMappings(mappings);
  if(!mappings.hasOwnProperty(name_str)) {
    notify_error({}, "missing_mapping_"+name_str, `No service key for tag service ${name_str}!`, `A tag service with name ${name_str} appears in the configuration without a corresponding Hydrus service key! You can set up a mapping for this name in the extension options (see the tag service name/key mappings input field). Whatever operation triggered this error has likely failed.`);
  }
  return mappings[name_str];
}

export function fileMetadataLookup(hash, apiurl, apikey, timeout, callback_succ, callback_always) {
    var url_xhr = new FetchXMLHttpRequest();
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
            callback_always(url_xhr.status, url_xhr.errorMessage);
    }
    url_xhr.onerror = (e) => {
        callback_always(url_xhr.status, url_xhr.errorMessage);
    }
    url_xhr.timeout = timeout;
    url_xhr.ontimeout = (e) => {
        callback_always(url_xhr.status, url_xhr.errorMessage);
    }
    url_xhr.send();
}

export function addTagToService(hash, tag, tag_service, is_remote_service, apiurl, apikey, timeout, serviceKeyMappings, callback) {
    var url_xhr = new FetchXMLHttpRequest();
    url_xhr.open("POST", apiurl + '/add_tags/add_tags', true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);
    url_xhr.setRequestHeader("Content-Type", "application/json");
    url_xhr.onload = (e) => callback(url_xhr.status, url_xhr.errorMessage);
    url_xhr.onerror = (e) => callback(url_xhr.status, url_xhr.errorMessage);
    url_xhr.timeout = timeout;
    url_xhr.ontimeout = (e) => callback(url_xhr.status, url_xhr.errorMessage);
    var req_data = {
        hash: hash,
        service_keys_to_tags: {}
    };
    req_data.service_keys_to_tags[keyForService(tag_service, serviceKeyMappings)] = [tag]
    url_xhr.send(JSON.stringify(req_data));
}

export function removeTagFromService(hash, tag, tag_service, is_remote_service, apiurl, apikey, timeout, serviceKeyMappings, callback) {
    var url_xhr = new FetchXMLHttpRequest();
    url_xhr.open("POST", apiurl + '/add_tags/add_tags', true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);
    url_xhr.setRequestHeader("Content-Type", "application/json");
    url_xhr.onload = (e) => callback(url_xhr.status, url_xhr.errorMessage);
    url_xhr.onerror = (e) => callback(url_xhr.status, url_xhr.errorMessage);
    url_xhr.timeout = timeout;
    url_xhr.ontimeout = (e) => callback(url_xhr.status, url_xhr.errorMessage);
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

export function add_subscription(downloader, keywords, dataFromConfig, interval, pause, additional_data, abort_after) {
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
    let xhr = new FetchXMLHttpRequest();
    xhr.open("POST", items.HyDownloaderURL + '/add_or_update_subscriptions', true);
    xhr.setRequestHeader("HyDownloader-Access-Key", items.HyDownloaderAccessKey);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.timeout = items.NetworkTimeout;
    xhr.onload = (e) => {
        if (chrome.runtime.lastError) {
            console.log(chrome.runtime.lastError.message);
        }
        chrome.runtime.sendMessage({'what': 'updateTabInfo'}, () => void chrome.runtime.lastError);
        if(xhr.status == 200)
        {
            notify_succ({}, 'addsub_succ', 'Subscription added', `Subscription with downloader ${downloader} and keyword ${keywords} added!`, '');
        } else {
            notify_error({}, 'fail_add_sub', 'Failed to add subscription', `Error: failed to add subscription (HTTP status: ${xhr.status}).${apiErrorDetails(xhr)}`, '');
        }
    }
    xhr.onerror = (e) => {
        notify_error({}, 'fail_add_sub', 'Failed to add subscription', `Error: failed to add subscription (network error).${apiErrorDetails(xhr)}`, '');
    }
    xhr.ontimeout = (e) => {
        notify_error({}, 'fail_add_sub', 'Failed to add subscription', `Error: failed to add subscription (network timeout)`, '');
    }
    xhr.send(JSON.stringify([newSub]));
  });
}

// Domain a set_user_agent action applies to, from its "domain" property and the
// URL of the active tab:
//   missing, null or "all"  -> null (the global fallback user agent)
//   "current"               -> hostname of the tab, e.g. sub.example.com
//   "current_base"          -> base domain of the tab, e.g. example.com (IP addresses
//                              and single-label hosts such as localhost stay as they are)
//   any other string        -> that string, unchanged
// -> undefined when it cannot be resolved (no http(s) tab URL for "current" /
// "current_base", or a non-string / empty domain), so a failed lookup can never
// silently turn into a global change.
export function resolveUserAgentDomain(domainOption, tabUrl) {
    if (domainOption === undefined || domainOption === null || domainOption === 'all') return null;
    if (typeof domainOption !== 'string' || domainOption.trim() === '') return undefined;
    if (domainOption !== 'current' && domainOption !== 'current_base') return domainOption;
    let url;
    try {
        url = new URL(String(tabUrl));
    } catch (e) {
        return undefined;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    const host = url.hostname.toLowerCase().replace(/\.+$/, '');
    if (host === '') return undefined;
    return domainOption === 'current' ? host : hcBaseDomainForHost(host).domain;
}

export function set_user_agent(action) {
    chrome.tabs.query({
      active: true,
      currentWindow: true
    }, function(tabs) {
    withCurrentClientCredentials(function(items) {
        let user_agent = navigator.userAgent;
        if(action.hasOwnProperty('user_agent')) user_agent = action.user_agent;
        const hydrusDefault = "Mozilla/5.0 (compatible; Hydrus Client)";
        const domain = resolveUserAgentDomain(action.domain, tabs && tabs[0] ? tabs[0].url : undefined);
        if(domain === undefined) {
            const needsTab = action.domain === 'current' || action.domain === 'current_base';
            notify_error({}, 'ua_fail', 'Failed to set user agent', needsTab ? `Error: the domain "${action.domain}" needs an active tab with an http(s) page, but the current tab has none.` : 'Error: the domain property of this action is invalid.', '');
            return;
        }
        if(user_agent.length === 0) user_agent = hydrusDefault;
        let ua_xhr = new FetchXMLHttpRequest();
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
                notify_error({}, 'ua_fail', 'Failed to set user agent', `Error: HTTP status code: ${ua_xhr.status}.${apiErrorDetails(ua_xhr)}`, '');
            }
        }
        ua_xhr.onerror = (e) => {
            notify_error({}, 'ua_fail', 'Failed to set user agent', `Error: network error.${apiErrorDetails(ua_xhr)}`, '');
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

export function switch_lookup_api() {
  hc_storage_get({
    PrimaryAPI: DEFAULT_PRIMARY_API
  }, function(items) {
    hc_storage_set({
      PrimaryAPI: items.PrimaryAPI === "hydrus" ? "hydownloader" : "hydrus"
    });
  });
}
