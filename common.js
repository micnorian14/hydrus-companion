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

const DEFAULT_BADGE_TITLE = "Hydrus Companion "+chrome.runtime.getManifest().version

const DEFAULT_API_URL = 'http://127.0.0.1:45869';
const DEFAULT_API_KEY = '';
const DEFAULT_HYDOWNLOADER_URL = 'http://127.0.0.1:53211';
const DEFAULT_HYDOWNLOADER_ACCESS_KEY = '';
const DEFAULT_CLIENT_IDS = '';
const DEFAULT_CURRENT_CLIENT = '';
const DEFAULT_HYDOWNLOADER_CURRENT_CLIENT = '';
const DEFAULT_HYDOWNLOADER_CLIENT_IDS = '';
const DEFAULT_COLOR_SCHEME = 'night'; // theme ID (see theming.js); 'night' and 'default' follow the color mode
const DEFAULT_UI_COLOR_MODE = 'dark'; // 'dark' (default) or 'light', see ui-color-mode.js
const DEFAULT_AUTOCOOKIES = false;
const DEFAULT_AUTOCOOKIES_DAYS = 7;
const DEFAULT_RANDOM_THEME = '';
const DEFAULT_AUTOCOOKIES_DOMAINS = '';
const DEFAULT_AUTOCOOKIES_NOTIFY = true;
const DEFAULT_AUTOCOOKIES_KEEP_SESSION_COOKIES = true;
const DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS = false;
const DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT = true;
const DEFAULT_IQDB3_SEND_ORIGINAL_ALWAYS = false;
const DEFAULT_IQDB3_SEND_ORIGINAL_NO_RESULT = true;
const DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS = false;
const DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT = true;
const DEFAULT_SAUCENAO_SIMILARITY = "70";
const DEFAULT_IQDB3_SIMILARITY = "70";
const DEFAULT_IQDB_SIMILARITY = "70";
const DEFAULT_COMPACT_NOTIFICATIONS = false;
const DEFAULT_INLINE_LINK_LOOKUP = true;
const DEFAULT_PRIMARY_API = 'hydrus';
const DEFAULT_EXTENSION_BADGE_COLOR = "#242424";
const DEFAULT_TAG_INPUT_SEPARATOR = ",";
const DEFAULT_NETWORK_TIMEOUT = 0;
const DEFAULT_LOOKUP_NETWORK_TIMEOUT = 0;
const DEFAULT_ALWAYS_ADD_TAGS = "";
const DEFAULT_INLINE_LOOKUP_LIMIT = 50;
const DEFAULT_GALLERY_WARNING = true;
const DEFAULT_DEFAULT_PAGE = "";
const DEFAULT_AUTO_MATCH_PAGE_BY_DOMAIN = false; // send to an open Hydrus url downloader/watcher page named after the site
const DEFAULT_INLINE_LINK_CONTEXT = false;
const DEFAULT_INLINE_LINK_OPACITY = 0.25;
const DEFAULT_RAW_JSON_MENU_CONFIG = false;
const DEFAULT_SMOL_POPUP = true;
const DEFAULT_ALLOW_OPACITY = false;
const DEFAULT_ALLOW_BORDERS = true;
const DEFAULT_LIMITED_INLINE_LINK_LOOKUP = false;
const DEFAULT_RED_BORDER_COLOR = "red";
const DEFAULT_GREEN_BORDER_COLOR = "green";
const DEFAULT_YELLOW_BORDER_COLOR = "yellow";
const DEFAULT_BLUE_BORDER_COLOR = "blue";
const DEFAULT_SILVER_BORDER_COLOR = "silver";
const DEFAULT_ALLOW_INLINE_TAGS = true;
const DEFAULT_RANDOMIZE_NOTIFICATION_TITLES = false;
const DEFAULT_INLINE_LOOKUP_URL_STRICT_MODE = false;
const DEFAULT_INLINE_LOOKUP_CSS_FOUND = '';
const DEFAULT_INLINE_LOOKUP_CSS_DELETED = '';
const DEFAULT_INLINE_LOOKUP_CSS_MIXED = '';
const DEFAULT_INLINE_LOOKUP_CSS_HIGHLIGHT = '';
const DEFAULT_INLINE_LOOKUP_CSS_ANCHOR = '';
const DEFAULT_INLINE_LOOKUP_CSS_SUBSCRIBED = '';
const DEFAULT_AUTOCOOKIES_SHUTUP = false;
const DEFAULT_WARN_CLOUDFLARE_COOKIES = true;
const DEFAULT_SAVE_VALUES_IN_SEQUENTIAL_TAGGER = true;
const DEFAULT_SNOW = false;
const DEFAULT_SAKURA = false;
const DEFAULT_LIVE2D_INTERACTION = false;
const DEFAULT_SENT_URL_FEEDBACK = false;
const DEFAULT_API_CRED_AUTOFILL = true;
const DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT = false;
const DEFAULT_COOKIE_BLACKLIST = '';
const DEFAULT_COOKIE_WHITELIST = '';
const DEFAULT_PIXIV_WORK_DISCOVERY_QUEUE_ARTIST_BLACKLIST = '';
//Destroys performance !!
//const DEFAULT_INLINE_LOOKUP_BLACKLIST = '^(https?:\\\/\\\/)?[^\/]*\\.[^\\\/\\?]+\\\/?$\r\n^(https?:\\\/\\\/)?[^\/]*\\.[^\\\/\\?]+\/posts[^\\\/]+$\r\n^(https?:\\\/\\\/)?[^\/]*\\.[^\\\/\\?]+\/[^\\&\\\/]+\\&s\\=list.*\r\n^(https?:\\\/\\\/)?[^\\\/\\.]*\\.?twitter.com\\\/?(([^\\\/]+\\\/?)(?<!status\\\/))+$';
const DEFAULT_INLINE_LOOKUP_BLACKLIST = '';
const DEFAULT_INLINE_LOOKUP_PAGE_BLACKLIST = '';
const DEFAULT_INLINE_LOOKUP_PAGE_WHITELIST = '';
const DEFAULT_DISABLE_INLINE_LINKS_4CHAN = false;
const DEFAULT_DISABLE_INLINE_LINKS_KOHLCHAN = false;
const DEFAULT_DISABLE_INLINE_LINKS_8CHAN = false;
const DEFAULT_DISABLE_INLINE_LINKS_SHAMIKOOO = false;
const DEFAULT_DISABLE_THEME_RANDOMIZATION = false;
const DEFAULT_INLINE_LOOKUP_URL_REPLACEMENTS = 'pixiv.net(/en)?/artworks/([0-9]+)\npixiv.net/member_illust.php?mode=medium&illust_id=$2\npixiv.net/artworks/([0-9]+)\npixiv.net/en/artworks/$1\npixiv.net/en/artworks/([0-9]+)\npixiv.net/artworks/$1\ni-f.pximg.net\ni.pximg.net\nimg2.gelbooru.com//?(.*)\nimg2.gelbooru.com/$1\nimg1.gelbooru.com//?(.*)\nimg1.gelbooru.com/$1\nimg1.gelbooru.com//?(.*)\nimg2.gelbooru.com/$1\nimg2.gelbooru.com//?(.*)\nimg1.gelbooru.com/$1\ni.4cdn.org/(\w+)/([0-9]+)s\.(\w+)\ni.4cdn.org/$1/$2.$3\n/x\\.com\n/twitter.com\ntwitter\\.com\nx.com';
const DEFAULT_SERVICE_KEY_MAPPINGS = 'my tags: 6c6f63616c2074616773\nlocal tags: 6c6f63616c2074616773\ndownloader tags: 646f776e6c6f616465722074616773'
const DEFAULT_DO_NOT_SYNC_SERVICE_KEY_MAPPINGS = false;
const DEFAULT_SUB_ASK_FOR_START_PAUSED = true;
const DEFAULT_SUB_ASK_FOR_CHECK_INTERVAL = true;
const DEFAULT_SUB_ASK_FOR_ADDITIONAL_TAGS = true;
const DEFAULT_SUB_ASK_FOR_ABORT_AFTER = true;
const DEFAULT_SUB_DEFAULT_START_PAUSED = true;
const DEFAULT_SUB_DEFAULT_CHECK_INTERVAL = 48;
const DEFAULT_SUB_DEFAULT_ADDITIONAL_TAGS = '';
const DEFAULT_SUB_DEFAULT_ABORT_AFTER = 25;
const DEFAULT_DO_NOT_SYNC = false;
const DEFAULT_INLINE_ICONS = true;
const DEFAULT_LIMITED_INLINE_ICONS = false;
const DEFAULT_INLINE_ICONS_PAGE_WHITELIST = '';
const DEFAULT_INLINE_ICONS_PAGE_BLACKLIST = 'discord.com';
const DEFAULT_INLINE_ICONS_WHITELIST = '';
const DEFAULT_INLINE_ICONS_BLACKLIST = '';
const DEFAULT_INLINE_ICONS_STYLESHEET = `.hydrus-action-icon {
    width: 20px;
    height: 20px;
    background-color: rgba(0, 0, 0, 0.5);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-family: Arial, sans-serif;
    cursor: pointer;
    border-radius: 50%;
}
.hydrus-action-icon:hover {
    background-color: rgba(255, 0, 0, 0.7);
    color: yellow;
}
.hydrus-icon-container {
    position: absolute;
    right: anchor(right);
    top: anchor(top);
    display: flex;
    flex-direction: row;
    gap: 5px;
    z-index: 1000;
}
`;
const DEFAULT_INLINE_ICONS_MIN_WIDTH = 36;
const DEFAULT_INLINE_ICONS_MIN_HEIGHT = 36;
const DEFAULT_MENU_CONFIG = JSON.stringify(
    [{
        "id": "send_current_tab",
        "title": "Send this tab to Hydrus",
        "action": "send_current_tab",
        "contexts": ["tab", "popup"],
        "shortcuts": [1]
    },
    {
        "id": "send_all_tabs",
        "title": "Send all tabs to Hydrus",
        "action": "send_all_tabs",
        "contexts": ["popup"],
    },
    {
        "id": "send_selected_tabs",
        "title": "Send selected tabs to Hydrus",
        "action": "send_selected_tabs",
        "contexts": ["tab", "popup"],
    },
    {
        "id": "send_tabs_right",
        "title": "Send tabs to the right to Hydrus",
        "action": "send_tabs_right",
        "contexts": ["tab", "popup"]
    },
    {
        "id": "send_to_hydrus_generic",
        "title": "Send to Hydrus",
        "inline_title": "Ψ",
        "action": "send_to_hydrus",
        "contexts": ["image", "video", "audio", "link", "inline_icon"]
    },
    {
        "id": "send_to_hydrus_selection",
        "title": "Send links from selection to Hydrus",
        "action": "send_to_hydrus",
        "contexts": ["selection"]
    },
    {
        "id": "send_to_hydrus_page",
        "title": "Send this page to Hydrus",
        "action": "send_to_hydrus",
        "contexts": ["page"]
    },
    {
        "id": "send_to_hydrus_hoverlink",
        "title": "Send to Hydrus (hovered link)",
        "action": "send_to_hydrus",
        "contexts": ["hoverlink"],
        "shortcuts": [2]
    },
    {
        "id": "saucenao_iqdb",
        "title": "SauceNao && IQDB lookup, then send to Hydrus page 'HC'",
        "action": "iqdb_saucenao",
        "contexts": ["image"],
        "lookup_mode": "saucenao_iqdb",
        "send_original": "on_fail",
        "saucenao_regex_filters": [".*pixiv.*", ".*gelbooru.*", ".*"],
        "iqdb_regex_filters": [".*gelbooru.*", ".*"],
        "target_page": "name",
        "target_page_name": "HC"
    },
    {
        "id": "saucenao_iqdb_hover",
        "title": "SauceNao && IQDB lookup, then send to Hydrus page 'HC' (hovered image)",
                                         "action": "iqdb_saucenao",
                                         "contexts": ["hoverimage"],
                                         "lookup_mode": "saucenao_iqdb",
                                         "send_original": "on_fail",
                                         "saucenao_regex_filters": [".*pixiv.*", ".*gelbooru.*", ".*"],
                                         "iqdb_regex_filters": [".*gelbooru.*", ".*"],
                                         "target_page": "name",
                                         "target_page_name": "HC",
                                         "shortcuts": [3]
    },
    {
        "id": "send_to_hydrus_tags",
        "title": "Ask for tags then send to Hydrus page 'HC'",
        "action": "send_to_hydrus",
        "contexts": ["image", "video", "audio", "link"],
        "target_page": "name",
        "target_page_name": "HC",
        "ask_tags": [
                        ["my tags"]
        ]
    },
    {
        "id": "send_to_hydrus_meme",
        "title": "Send to Hydrus page 'HC', tag with meme",
        "action": "send_to_hydrus",
        "contexts": ["image", "video", "audio", "link"],
        "target_page": "name",
        "target_page_name": "HC",
        "tags": {
            "my tags": ["meme"]
        }
    },
    {
        "id": "saucenao_simple",
        "title": "SauceNao reverse image search",
        "action": "simple_lookup",
        "contexts": ["image"],
        "sites": ["saucenao"]
    },
    {
        "id": "yandex",
        "title": "Yandex reverse image search",
        "action": "simple_lookup",
        "contexts": ["image", "link", "selection"],
        "sites": ["yandex"],
        "target": "current_tab"
    },
    {
        "id": "yandex_iqdb_saucenao",
        "title": "Yandex + IQDB + SauceNao reverse image search",
        "action": "simple_lookup",
        "contexts": ["image", "link"],
        "sites": ["yandex", "iqdb", "saucenao"],
    },
    {
        "id": "tracedotmoe",
        "title": "trace.moe lookup",
        "action": "simple_lookup",
        "contexts": ["image"],
        "sites": ["tracedotmoe"],
    },
    {
        "id": "open_links",
        "title": "Open links in selection in new tabs",
        "action": "open_links",
        "contexts": ["selection"]
    },
    {
        "id": "#cookiegroup_current_site_cookies",
        "title": "Download cookies for this site",
        "action": "get_current_cookies",
        "contexts": ["popup"],
        "display_only": false
    },
    {
        "id": "#cookiegroup_current_site_cookies_send",
        "title": "Send cookies from this site to Hydrus",
        "action": "send_current_cookies",
        "contexts": ["popup"]
    },
    {
        "id": "reset_user_agent_current_site",
        "title": "Reset Hydrus user agent for this site to default",
        "action": "set_user_agent",
        "contexts": ["popup"],
        "domain": "current_base",
        "user_agent": ""
    }
    ], null, 2);
const TAG_SHORTHAND_SEPARATOR = '---';
const DEFAULT_MY_TAGS = [
    "t,tagme",
    "ai,ai generated",
    TAG_SHORTHAND_SEPARATOR,
    "m,meme",
    "ref,reference"
];

const SEND_TAB_CONTEXTS = ["tab", "hidden", "page", "popup"];
const COPY_LINKS_CONTEXTS = ["selection", "hidden"];
const OPEN_LINKS_CONTEXTS = ["selection", "hidden", "popup", "inline_link_multiple"];
const SEND_TO_HYDRUS_CONTEXTS = ['link', 'image', 'video', 'audio', 'hoverlink', 'hoverimage', 'inline_link', 'inline_link_multiple', 'page', 'selection', 'inline_icon'];
const REGULAR_DOWNLOAD_CONTEXTS = ['link', 'image', 'video', 'audio', 'hoverlink', 'hoverimage', 'inline_link', 'inline_link_multiple', 'inline_icon'];
const SIMPLE_LOOKUP_CONTEXTS = ["selection", "hidden", "popup", "tab", "link", "image", "video", "audio", "hoverlink", "hoverimage", "inline_link", "inline_link_multiple", "selection", 'inline_icon'];
const IQDB_SAUCENAO_CONTEXTS = ["selection", "hidden", "popup", "tab", "link", "image", "hoverlink", "hoverimage", "inline_link", "inline_link_multiple","selection",'inline_icon'];
const SWITCH_CLIENT_CONTEXTS = ["popup", "hidden"];
const SET_USER_AGENT_CONTEXTS = ["popup", "hidden"];
const CLOSE_KNOWN_TABS_CONTEXTS = ["popup", "hidden"];
const TOGGLE_INLINE_CONTEXTS = ["popup", "hidden", "page"];
const COOKIES_CONTEXTS = ["hidden","popup"];
const ADD_SUBSCRIPTION_CONTEXTS = ["hidden", "page", "popup"];
const ALL_CONTEXTS = ["link","image","video","audio","hoverlink","hoverimage","inline_link","inline_link_multiple","page","tab","hidden","popup","selection",'inline_icon'];
const CONTEXTMENU_CONTEXTS = ["link","image","video","audio","page","tab","selection"];
const SEND_URLS_FROM_CURRENT_PAGE_CONTEXTS = ["popup", "hidden"];

const action_to_contexts = {
    'open_links': OPEN_LINKS_CONTEXTS,
    'copy_links': COPY_LINKS_CONTEXTS,
    'send_to_hydrus': SEND_TO_HYDRUS_CONTEXTS,
    'simple_lookup': SIMPLE_LOOKUP_CONTEXTS,
    'iqdb': IQDB_SAUCENAO_CONTEXTS,
    'iqdb3d': IQDB_SAUCENAO_CONTEXTS,
    'saucenao': IQDB_SAUCENAO_CONTEXTS,
    'iqdb_saucenao': IQDB_SAUCENAO_CONTEXTS,
    'send_current_tab': SEND_TAB_CONTEXTS,
    'send_all_tabs': SEND_TAB_CONTEXTS,
    'send_tabs_left': SEND_TAB_CONTEXTS,
    'send_tabs_right': SEND_TAB_CONTEXTS,
    'send_selected_tabs': SEND_TAB_CONTEXTS,
    'send_tabs_url_filter': SEND_TAB_CONTEXTS,
    'switch_client': SWITCH_CLIENT_CONTEXTS,
    'set_user_agent': SET_USER_AGENT_CONTEXTS,
    'close_known_tabs': CLOSE_KNOWN_TABS_CONTEXTS,
    'toggle_inline_link_lookup': TOGGLE_INLINE_CONTEXTS,
    'refresh_inline_link_lookup': TOGGLE_INLINE_CONTEXTS,
    'toggle_inline_icons': TOGGLE_INLINE_CONTEXTS,
    'refresh_inline_icons': TOGGLE_INLINE_CONTEXTS,
    'switch_lookup_api': SWITCH_CLIENT_CONTEXTS,
    'restore_rightclick': TOGGLE_INLINE_CONTEXTS,
    'get_all_cookies': COOKIES_CONTEXTS,
    'get_current_cookies': COOKIES_CONTEXTS,
    'send_current_cookies': COOKIES_CONTEXTS,
    'send_all_cookies': COOKIES_CONTEXTS,
    'send_autocookies': COOKIES_CONTEXTS,
    'separator': CONTEXTMENU_CONTEXTS,
    'add_subscription': ADD_SUBSCRIPTION_CONTEXTS,
    'trigger_shortcut': ALL_CONTEXTS,
    'none': ALL_CONTEXTS,
    'send_urls_from_current_page': SEND_URLS_FROM_CURRENT_PAGE_CONTEXTS,
    'regular_download': REGULAR_DOWNLOAD_CONTEXTS,
};

const extension_prefix = "chrome-extension://"; // Chromium-only (Firefox support was dropped in this fork)

function processUrlReplacements(replacements)
{
  let urlReplacements = replacements.split("\n");
  let finalURLReplacements = [];
  for(var i = 0; i < urlReplacements.length; i++) {
      let trimmed = urlReplacements[i].trim();
      if(trimmed.length > 0) {
          if(finalURLReplacements.length % 2 == 0) {
              finalURLReplacements.push(new RegExp(trimmed));
          } else {
              finalURLReplacements.push(trimmed);
          }
      }
  }
  return finalURLReplacements;
}

function getUrlsWithReplacements(origUrl, urlReplacements)
{
  let res = [origUrl];
  for(var i = 0; i < urlReplacements.length; i+=2) {
      if(i+1 >= urlReplacements.length) break;
      let from_ = urlReplacements[i];
      let to_ = urlReplacements[i+1];
      let replaced = origUrl.replace(from_, to_);
      if(origUrl != replaced) {
          res.push(replaced);
      }
  }
  return res;
}

function elementFromStr(str) {
    let wrapper = document.createElement('div');
    wrapper.innerHTML = str;
    return wrapper.firstChild;
}

function getActualContexts(item) {
    return item['contexts'] === 'any' ? action_to_contexts[item['action']] : item['contexts'];
}

function replaceAll(str, search, replacement) {
    return str.replace(new RegExp(escapeRegExp(search), 'g'), replacement);
};

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function is_valid_url_for_lookup(url, strict) {
    if (url.trim().length == 0) return false;
    if (strict && url.trim().endsWith('#')) return false;
    var forbidden_prefixes = ['javascript:', 'data:', 'chrome-extension:', 'moz-extension:', 'about:', 'vivaldi:', 'chrome:', 'mailto:'];
    for (var i = 0; i < forbidden_prefixes.length; i++) {
        if (url.startsWith(forbidden_prefixes[i])) return false;
    }
    return true;
}

function hc_storage_get(opts, callback) {
  chrome.storage.local.get({
    DoNotSync: false,
  }, function(localOpts){
    if(localOpts.DoNotSync) {
      chrome.storage.local.get(opts, callback);
    } else {
      chrome.storage.sync.get(opts, callback);
    }
  });
}

function hc_storage_set(opts, callback) {
  chrome.storage.local.get({
    DoNotSync: false,
  }, function(localOpts){
    if(localOpts.DoNotSync) {
      chrome.storage.local.set(opts, callback);
    } else {
      chrome.storage.sync.set(opts, callback);
    }
  });
}

// Native fetch()-based stand-in for XMLHttpRequest (MV3 service workers have no XHR).
// Keeps the XHR-style contract used throughout the extension (open/setRequestHeader/send,
// status/statusText/responseText/responseURL, onload/onerror/ontimeout, timeout in ms) and adds:
//   - exactly one of onload/onerror/ontimeout fires per request (a timeout no longer also fires onerror)
//   - real AbortController timeouts that cancel the underlying request
//   - errorMessage: the API's own error text (Hydrus returns JSON {"error": ...}) for non-2xx responses,
//     or a description of the network failure / timeout
//   - no unhandled promise rejections, even if a handler throws or the body cannot be read
class FetchXMLHttpRequest {
    constructor() {
        this.method = 'GET';
        this.url = '';
        this.async = true;
        this.headers = {};
        this.body = null;
        this.timeout = 0;
        this.status = 0;
        this.statusText = '';
        this.responseText = '';
        this.responseURL = '';
        this.errorMessage = '';
        this.timeoutId = 0;

        // Event handlers
        this.onload = null;
        this.onerror = null;
        this.ontimeout = null;

        // Internal state
        this.request = null;
        this.aborted = false;
        this.timedOut = false;
        this.done = false;
        this.responseHeaders = null;
    }

    open(method, url, async = true) {
        this.method = method;
        this.url = url;
        this.async = async;
    }

    setRequestHeader(header, value) {
        this.headers[header] = value;
    }

    getResponseHeader(name) {
        return this.responseHeaders ? this.responseHeaders.get(name) : null;
    }

    send(body = null) {
        this.body = body;

        const controller = new AbortController();
        this.request = controller;

        const fetchOptions = {
            method: this.method,
            headers: this.headers,
            body: (this.method === 'GET' || this.method === 'HEAD') ? undefined : (body === null ? undefined : body),
            signal: controller.signal
        };

        if (this.timeout > 0) {
            this.timeoutId = setTimeout(() => {
                if (this.done || this.aborted) return;
                this.timedOut = true;
                this.errorMessage = 'Network timeout after ' + this.timeout + ' ms';
                controller.abort();
                this._finish('ontimeout', 'timeout');
            }, this.timeout);
        }

        let pending;
        try {
            pending = fetch(this.url, fetchOptions);
        } catch (error) {
            // e.g. an invalid URL or header value throws synchronously
            pending = Promise.reject(error);
        }

        pending
            .then(response => {
                this.status = response.status;
                this.statusText = response.statusText;
                this.responseURL = response.url;
                this.responseHeaders = response.headers;
                return response.text().then(text => {
                    if (this.done || this.aborted) return;
                    this.responseText = text;
                    this.errorMessage = response.ok ? '' : extractApiErrorMessage(text, response.status, response.statusText);
                    this._finish('onload', 'load');
                });
            })
            .catch(error => {
                if (this.done || this.aborted) return; // timed out or aborted: already handled
                this.errorMessage = 'Network error' + (error && error.message ? ': ' + error.message : '');
                this._finish('onerror', 'error');
            });
    }

    _finish(handlerName, eventType) {
        if (this.done) return;
        this.done = true;
        clearTimeout(this.timeoutId);
        const handler = this[handlerName];
        if (typeof handler !== 'function') return;
        let evt;
        try {
            evt = typeof Event === 'function' ? new Event(eventType) : { type: eventType };
        } catch (e) {
            evt = { type: eventType };
        }
        try {
            handler.call(this, evt);
        } catch (error) {
            // Never let a throwing handler (e.g. JSON.parse on an unexpected body) become an unhandled rejection.
            console.warn('Hydrus Companion: error in ' + eventType + ' handler for ' + this.method + ' ' + this.url + ':', error);
        }
    }

    abort() {
        this.aborted = true;
        clearTimeout(this.timeoutId);
        if (this.request) {
            this.request.abort();
        }
    }
}

// Pull a human-readable error out of an API error response body.
// Hydrus Client API errors are JSON: {"error": "...", "exception_type": "...", "status_code": 403, ...}.
// hydownloader and other services may return JSON or plain text/HTML.
function extractApiErrorMessage(text, status, statusText = '', maxLength = 300) {
    let message = '';
    if (typeof text === 'string' && text.trim().length > 0) {
        try {
            const parsed = JSON.parse(text);
            if (parsed && typeof parsed === 'object') {
                const err = parsed.error !== undefined ? parsed.error : (parsed.message !== undefined ? parsed.message : parsed.detail);
                if (typeof err === 'string') {
                    message = err;
                } else if (err !== undefined) {
                    message = JSON.stringify(err);
                }
                if (message && typeof parsed.exception_type === 'string' && parsed.exception_type.length > 0) {
                    message = parsed.exception_type + ': ' + message;
                }
            } else if (typeof parsed === 'string') {
                message = parsed;
            }
        } catch (e) {
            message = text.replace(/<[^>]*>/g, ' ');
        }
    }
    message = message.replace(/\s+/g, ' ').trim();
    if (message.length > maxLength) message = message.slice(0, maxLength - 1) + '\u2026';
    if (!message) {
        message = status ? ('HTTP ' + status + (statusText ? ' ' + statusText : '')) : '';
    }
    return message;
}

// Short " Details: ..." suffix for notifications, or '' when there is nothing useful to add.
function apiErrorDetails(xhr) {
    if (!xhr || !xhr.errorMessage) return '';
    return ' Details: ' + xhr.errorMessage;
}

// Promise wrapper around FetchXMLHttpRequest. Never rejects; resolves to
// { ok, status, statusText, text, json, errorMessage, timedOut, networkError }.
function hcRequest({ method = 'GET', url, headers = {}, body = null, timeout = 0 }) {
    return new Promise(resolve => {
        const xhr = new FetchXMLHttpRequest();
        const result = (extra) => Object.assign({
            ok: false,
            status: xhr.status,
            statusText: xhr.statusText,
            text: xhr.responseText,
            json: null,
            errorMessage: xhr.errorMessage,
            timedOut: false,
            networkError: false
        }, extra);
        try {
            xhr.open(method, url, true);
            for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
            xhr.timeout = timeout;
            xhr.onload = () => {
                let json = null;
                try { json = JSON.parse(xhr.responseText); } catch (e) { }
                resolve(result({ ok: xhr.status >= 200 && xhr.status < 300, json: json }));
            };
            xhr.onerror = () => resolve(result({ networkError: true }));
            xhr.ontimeout = () => resolve(result({ timedOut: true }));
            xhr.send(body);
        } catch (error) {
            resolve(result({ networkError: true, errorMessage: 'Request failed: ' + (error && error.message ? error.message : error) }));
        }
    });
}

function mergeHydownloaderFileStatusResults(results) {
  let result = results[0];
  for(let i = 1; i < results.length; ++i) {
    result.queue_info = result.queue_info.concat(results[i].queue_info);
    result.anchor_info |= results[i].anchor_info;
    result.known_url_info = result.known_url_info.concat(results[i].known_url_info);
    result.existing_subscriptions = result.existing_subscriptions.concat(results[i].existing_subscriptions);
    if(result.gallerydl_downloader === '') result.gallerydl_downloader = results[i].gallerydl_downloader;
    if(result.sub_downloader === '') {
      result.sub_downloader = results[i].sub_downloader;
      result.sub_keywords = results[i].sub_keywords;
    }
    if(result.gallerydl_downloader === '') result.gallerydl_downloader = results[i].gallerydl_downloader;
  }
  return result;
}

function fileStatusLookup(api, url, apiurl, apikey, timeout, no_replacements, callback_succ, callback_always) {
  if(no_replacements) {
    fileStatusLookupWithMultipleUrls(api, [url], apiurl, apikey, timeout, callback_succ, callback_always);
  } else {
    hc_storage_get({
      InlineLookupURLReplacements: DEFAULT_INLINE_LOOKUP_URL_REPLACEMENTS
    }, function(items) {
      let allUrls = getUrlsWithReplacements(url, processUrlReplacements(items.InlineLookupURLReplacements));
      fileStatusLookupWithMultipleUrls(api, allUrls, apiurl, apikey, timeout, callback_succ, callback_always);
    });
  }
}

function fileStatusLookupWithMultipleUrls(api, urls, apiurl, apikey, timeout, callback_succ, callback_always) {
    hc_storage_get({
        PrimaryAPI: DEFAULT_PRIMARY_API
    }, function(items) {
        if(api == "hydrus") {
            var url_xhr = new FetchXMLHttpRequest();
            url_xhr.open("GET", apiurl + '/add_urls/get_url_files' + format_params({
                url: urls[0]
            }), true);
            url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);

            url_xhr.onload = (e) => {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
                if (url_xhr.status == 200) {
                    var response = JSON.parse(url_xhr.responseText)["url_file_statuses"];
                    if(response.length == 0 && urls.length > 1) {
                      fileStatusLookupWithMultipleUrls(api, urls.slice(1), apiurl, apikey, timeout, callback_succ, callback_always);
                    } else {
                      callback_succ(response);
                      callback_always(url_xhr.status, url_xhr.errorMessage);
                    }
                } else {
                  if(urls.length > 1) {
                    fileStatusLookupWithMultipleUrls(api, urls.slice(1), apiurl, apikey, timeout, callback_succ, callback_always);
                  } else {
                    callback_always(url_xhr.status, url_xhr.errorMessage);
                  }
                }
            }
            url_xhr.onerror = (e) => {
                callback_always(url_xhr.status, url_xhr.errorMessage);
            }
            url_xhr.timeout = timeout;
            url_xhr.ontimeout = (e) => {
                callback_always(url_xhr.status, url_xhr.errorMessage);
            }
            url_xhr.send();
        } else if(api == "hydownloader")
        {
            url_xhr = new FetchXMLHttpRequest();
            url_xhr.open("POST", apiurl + '/url_info', true);
            url_xhr.setRequestHeader("HyDownloader-Access-Key", apikey);
            url_xhr.setRequestHeader("Content-Type", "application/json");

            url_xhr.onload = (e) => {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
                if (url_xhr.status == 200) {
                    var response = mergeHydownloaderFileStatusResults(JSON.parse(url_xhr.responseText));
                    callback_succ(response);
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
            url_xhr.send(JSON.stringify({'urls': urls}));
        }
    });
}

function urlInfoLookup(api, url, apiurl, apikey, timeout, no_replacements, callback_succ, callback_always) {
  if(no_replacements) {
    urlInfoLookupWithMultipleUrls(api, [url], apiurl, apikey, timeout, callback_succ, callback_always);
  } else {
    hc_storage_get({
      InlineLookupURLReplacements: DEFAULT_INLINE_LOOKUP_URL_REPLACEMENTS
    }, function(items) {
      let allUrls = getUrlsWithReplacements(url, processUrlReplacements(items.InlineLookupURLReplacements));
      urlInfoLookupWithMultipleUrls(api, allUrls, apiurl, apikey, timeout, callback_succ, callback_always);
    });
  }
}

function urlInfoLookupWithMultipleUrls(api, urls, apiurl, apikey, timeout, callback_succ, callback_always) {
    if(api === "hydrus") {
        var url_xhr = new FetchXMLHttpRequest();
        url_xhr.open("GET", apiurl + '/add_urls/get_url_info' + format_params({
            url: urls[0]
        }), true);
        url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);

        url_xhr.onload = (e) => {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
                if (url_xhr.status == 200) {
                    var response = JSON.parse(url_xhr.responseText);
                    if(response.url_type === 5 && urls.length > 1) {
                      urlInfoLookupWithMultipleUrls(api, urls.slice(1), apiurl, apikey, timeout, callback_succ, callback_always);
                    } else {
                      callback_succ(response);
                      callback_always(url_xhr.status, url_xhr.errorMessage);
                    }
                } else {
                  if(urls.length > 1) {
                    urlInfoLookupWithMultipleUrls(api, urls.slice(1), apiurl, apikey, timeout, callback_succ, callback_always);
                  } else {
                    callback_always(url_xhr.status, url_xhr.errorMessage);
                  }
                }
        }
        url_xhr.onerror = (e) => {
            callback_always(url_xhr.status, url_xhr.errorMessage);
        }
        url_xhr.timeout = timeout;
        url_xhr.ontimeout = (e) => {
            callback_always(url_xhr.status, url_xhr.errorMessage);
        }
        url_xhr.send();
    } else if(api === "hydownloader")
    {
        url_xhr = new FetchXMLHttpRequest();
        url_xhr.open("POST", apiurl + '/url_info', true);
        url_xhr.setRequestHeader("HyDownloader-Access-Key", apikey);
        url_xhr.setRequestHeader("Content-Type", "application/json");

        url_xhr.onload = (e) => {
                if (chrome.runtime.lastError) {
                    console.log(chrome.runtime.lastError.message);
                }
                if (url_xhr.status == 200) {
                    var response = mergeHydownloaderFileStatusResults(JSON.parse(url_xhr.responseText));
                    callback_succ(response);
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
        url_xhr.send(JSON.stringify({'urls': urls}));
    }
}

function extractDatabaseStatus(api, response)
{
    let inDB = false;
    let deleted = false;
    let anchorFound = false;
    let inHyDownloaderDB = false;
    let subscribed = false;
    let deletedDuplicate = false;
    if(api == "hydrus")
    {
        for (let i = 0; i < response.length; ++i) {
            if (response[i]["status"] == 2) inDB = true;
            if (response[i]["status"] == 3) deleted = true;
            if (response[i]["note"].toLowerCase().includes("deleted in duplicate filter")) deletedDuplicate = true;
        }
    } else if(api == "hydownloader")
    {
        anchorFound = response["anchor_info"];
        subscribed = response["existing_subscriptions"].length > 0;
        for(let i = 0; i < response["known_url_info"].length; ++i)
        {
            const status = response["known_url_info"][i].status;
            inDB = inDB || status === 2 || status === 4;
            deleted = deleted || status > 2;
            inHyDownloaderDB = inHyDownloaderDB || status === 0;
        }
    }
    return [inDB, deleted, anchorFound, inHyDownloaderDB, subscribed, deletedDuplicate];
}

function withCurrentClientCredentials(callback, action = {}) {
    chrome.storage.local.get({
        DoNotSyncCurrentClient: DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT,
        DoNotSyncServiceKeyMappings: DEFAULT_DO_NOT_SYNC_SERVICE_KEY_MAPPINGS,
        CurrentClient: DEFAULT_CURRENT_CLIENT,
        HyDCurrentClient: DEFAULT_HYDOWNLOADER_CURRENT_CLIENT,
        ServiceKeyMappings: DEFAULT_SERVICE_KEY_MAPPINGS
    }, function(local_items) {
        hc_storage_get({
            APIURL: DEFAULT_API_URL,
            APIKey: DEFAULT_API_KEY,
            ClientIDs: DEFAULT_CLIENT_IDS,
            CurrentClient: DEFAULT_CURRENT_CLIENT,
            NetworkTimeout: DEFAULT_NETWORK_TIMEOUT,
            HyDownloaderURL: DEFAULT_HYDOWNLOADER_URL,
            HyDownloaderAccessKey: DEFAULT_HYDOWNLOADER_ACCESS_KEY,
            HyDCurrentClient: DEFAULT_HYDOWNLOADER_CURRENT_CLIENT,
            HyDClientIDs: DEFAULT_HYDOWNLOADER_CLIENT_IDS,
            PrimaryAPI: DEFAULT_PRIMARY_API,
            ServiceKeyMappings: DEFAULT_SERVICE_KEY_MAPPINGS
        }, function(items) {
            var curr_client = items.CurrentClient;
            var hyd_curr_client = items.HyDCurrentClient;
            var serviceKeyMappings = items.ServiceKeyMappings;
            if(local_items.DoNotSyncCurrentClient) {
                curr_client = local_items.CurrentClient;
                hyd_curr_client = local_items.HyDCurrentClient;
            }
            if(local_items.DoNotSyncServiceKeyMappings) {
              serviceKeyMappings = local_items.ServiceKeyMappings;
            }
            if (action.hasOwnProperty('client_id')) curr_client = action.client_id;
            if (action.hasOwnProperty('hydownloader_client_id')) curr_client = action.client_id;

            var api_urls = items.APIURL.split(',');
            var api_keys = items.APIKey.split(',');
            var client_ids = items.ClientIDs.split(',');
            for (var i = 0; i < api_urls.length; i++) {
                api_urls[i] = api_urls[i].trim();
                while (api_urls[i].slice(-1) === "/") api_urls[i] = api_urls[i].slice(0, -1);
                api_keys[i] = api_keys[i].trim();
            }

            var hyd_api_urls = items.HyDownloaderURL.split(',');
            var hyd_api_keys = items.HyDownloaderAccessKey.split(',');
            var hyd_client_ids = items.HyDClientIDs.split(',');
            for (i = 0; i < hyd_api_urls.length; i++) {
                hyd_api_urls[i] = hyd_api_urls[i].trim();
                while (hyd_api_urls[i].slice(-1) === "/") hyd_api_urls[i] = hyd_api_urls[i].slice(0, -1);
                hyd_api_keys[i] = hyd_api_keys[i].trim();
            }

            var res = {
                CurrentClient: curr_client,
                HyDCurrentClient: hyd_curr_client,
                ServiceKeyMappings: serviceKeyMappings
            };
            res.APIURL = api_urls[0];
            res.APIKey = api_keys[0];
            res.HyDownloaderURL = hyd_api_urls[0];
            res.HyDownloaderAccessKey = hyd_api_keys[0];
            res.NetworkTimeout = items.NetworkTimeout;
            for (i = 0; i < client_ids.length; i++) {
                if (client_ids[i] == curr_client) {
                    res.APIURL = api_urls[i];
                    res.APIKey = api_keys[i];
                }
            }
            for (i = 0; i < hyd_client_ids.length; i++) {
                if (hyd_client_ids[i] == hyd_curr_client) {
                    res.HyDownloaderURL = hyd_api_urls[i];
                    res.HyDownloaderAccessKey = hyd_api_keys[i];
                }
            }
            if(items.PrimaryAPI == "hydrus")
            {
                res.PrimaryURL = res.APIURL;
                res.PrimaryKey = res.APIKey;
            }
            else if(items.PrimaryAPI == "hydownloader")
            {
                res.PrimaryURL = res.HyDownloaderURL;
                res.PrimaryKey = res.HyDownloaderAccessKey;
            }
            res.PrimaryAPI = items.PrimaryAPI;

            callback(res);
        });
    });
}

function format_params(params) {
    return "?" + Object
        .keys(params)
        .map(function(key) {
            return key + "=" + encodeURIComponent(params[key])
        })
        .join("&")
}

function get_div_bkg_image(div) {
    var bg_url = div.style.backgroundImage;
    // ^ Either "" or url("...urlhere..")
    bg_url = /^url\((['"]?)(.*)\1\)$/.exec(bg_url);
    bg_url = bg_url ? bg_url[2] : ""; // If matched, retrieve url, otherwise ""
    return bg_url;
}

function arr_intersection(arr1, arr2) {
    var res = [];
    for (var i = 0; i < arr1.length; i++) {
        if (arr2.includes(arr1[i])) {
            res.push(arr1[i]);
        }
    }
    return res;
}

function get_random_id(disable) {
    if (disable) return '';
    return Math.random().toString(36);
}

let _recreateMenusInFlight = false;
let _recreateMenusPending = false;

function recreate_menus() {
    if (_recreateMenusInFlight) {
        _recreateMenusPending = true;
        return;
    }
    _recreateMenusInFlight = true;
    _recreateMenusPending = false;
    getMultiItemConfig(function(MenuConfigRaw) {
        let menuConfig = [];
        try {
            menuConfig = JSON.parse(MenuConfigRaw);
        } catch (err) {
            console.error("Failed to parse menu config:", err);
            _recreateMenusInFlight = false;
            if (_recreateMenusPending) recreate_menus();
            return;
        }
        chrome.contextMenus.removeAll(function() {
            if (chrome.runtime.lastError) {
                console.warn("contextMenus.removeAll error:", chrome.runtime.lastError.message);
            }
            for (var i = 0; i < menuConfig.length; i++) {
                if (isMenuDisabled(menuConfig[i]) || isMenuHidden(menuConfig[i])) continue;
                const is_separator = menuConfig[i]['action'] == 'separator';
                var intersection = arr_intersection(["page", "image", "link", "video", "audio", "selection"], menuConfig[i]['contexts']);
                let menuData = {
                    "contexts": intersection,
                    "id": menuConfig[i]['id']
                };
                if (is_separator) {
                    menuData["type"] = "separator";
                } else {
                    menuData["title"] = menuConfig[i]['title'];
                }
                if (menuConfig[i].hasOwnProperty("parent_id")) {
                    menuData["parentId"] = menuConfig[i]['parent_id'];
                }
                if (intersection.length > 0) {
                    chrome.contextMenus.create(menuData, function() {
                        if (chrome.runtime.lastError) {
                            console.warn("contextMenus.create error:", chrome.runtime.lastError.message);
                        }
                    });
                }
            }
            _recreateMenusInFlight = false;
            if (_recreateMenusPending) {
                recreate_menus();
            }
        });
    });
}

function isMenuDisabled(menuItem) {
    if (menuItem.hasOwnProperty("enabled") && !menuItem.enabled) return true;
    return false;
}

function isMenuHidden(menuItem) {
    if (menuItem.hasOwnProperty("visible") && !menuItem.visible) return true;
    return false;
}

//To work around the 8192 byte quota per storage item
function getMultiItemConfig(callback, configName = 'MenuConfig') {
    hc_storage_get({
        [`${configName}0`]: '*INVALID*',
        [`${configName}1`]: '',
        [`${configName}2`]: '',
        [`${configName}3`]: '',
        [`${configName}4`]: '',
        [`${configName}5`]: '',
        [`${configName}6`]: '',
        [`${configName}7`]: '',
        [`${configName}8`]: '',
        [`${configName}9`]: ''
    }, function(items) {
        let cfg = '';
        for (let i = 0; i <= 9; i++) {
            cfg += items[`${configName}${i}`];
        }
        if (cfg == '*INVALID*') {
            cfg = configName === 'MenuConfig' ? DEFAULT_MENU_CONFIG : '';
        }
        callback(cfg);
    });
}

function lengthInUtf8Bytes(str) {
    return (new TextEncoder('utf-8').encode(str)).length;
}

function ready(callbackFunc) {
    if (document.readyState !== 'loading') {
        callbackFunc();
    } else {
        document.addEventListener('DOMContentLoaded', callbackFunc);
    }
}

// ---------------------------------------------------------------------------
// ES module bridge (keep this at the end of the file).
// Pages and the content script load common.js as a classic script, where the
// declarations above are already globals. The MV3 service worker is an ES
// module and imports this file through bg/common.js; in a module, top-level
// declarations stay module-scoped, so they are published here on one namespace
// object. No 'export' syntax, so the file stays valid as a classic script.
// When adding a top-level declaration above, add it here and to bg/common.js
// (tests/common.test.mjs fails if they drift apart).
globalThis.HydrusCompanionCommon = Object.freeze({
    DEFAULT_BADGE_TITLE,
    DEFAULT_API_URL,
    DEFAULT_API_KEY,
    DEFAULT_HYDOWNLOADER_URL,
    DEFAULT_HYDOWNLOADER_ACCESS_KEY,
    DEFAULT_CLIENT_IDS,
    DEFAULT_CURRENT_CLIENT,
    DEFAULT_HYDOWNLOADER_CURRENT_CLIENT,
    DEFAULT_HYDOWNLOADER_CLIENT_IDS,
    DEFAULT_COLOR_SCHEME,
    DEFAULT_UI_COLOR_MODE,
    DEFAULT_AUTOCOOKIES,
    DEFAULT_AUTOCOOKIES_DAYS,
    DEFAULT_RANDOM_THEME,
    DEFAULT_AUTOCOOKIES_DOMAINS,
    DEFAULT_AUTOCOOKIES_NOTIFY,
    DEFAULT_AUTOCOOKIES_KEEP_SESSION_COOKIES,
    DEFAULT_IQDB_SEND_ORIGINAL_ALWAYS,
    DEFAULT_IQDB_SEND_ORIGINAL_NO_RESULT,
    DEFAULT_IQDB3_SEND_ORIGINAL_ALWAYS,
    DEFAULT_IQDB3_SEND_ORIGINAL_NO_RESULT,
    DEFAULT_SAUCENAO_SEND_ORIGINAL_ALWAYS,
    DEFAULT_SAUCENAO_SEND_ORIGINAL_NO_RESULT,
    DEFAULT_SAUCENAO_SIMILARITY,
    DEFAULT_IQDB3_SIMILARITY,
    DEFAULT_IQDB_SIMILARITY,
    DEFAULT_COMPACT_NOTIFICATIONS,
    DEFAULT_INLINE_LINK_LOOKUP,
    DEFAULT_PRIMARY_API,
    DEFAULT_EXTENSION_BADGE_COLOR,
    DEFAULT_TAG_INPUT_SEPARATOR,
    DEFAULT_NETWORK_TIMEOUT,
    DEFAULT_LOOKUP_NETWORK_TIMEOUT,
    DEFAULT_ALWAYS_ADD_TAGS,
    DEFAULT_INLINE_LOOKUP_LIMIT,
    DEFAULT_GALLERY_WARNING,
    DEFAULT_DEFAULT_PAGE,
    DEFAULT_AUTO_MATCH_PAGE_BY_DOMAIN,
    DEFAULT_INLINE_LINK_CONTEXT,
    DEFAULT_INLINE_LINK_OPACITY,
    DEFAULT_RAW_JSON_MENU_CONFIG,
    DEFAULT_SMOL_POPUP,
    DEFAULT_ALLOW_OPACITY,
    DEFAULT_ALLOW_BORDERS,
    DEFAULT_LIMITED_INLINE_LINK_LOOKUP,
    DEFAULT_RED_BORDER_COLOR,
    DEFAULT_GREEN_BORDER_COLOR,
    DEFAULT_YELLOW_BORDER_COLOR,
    DEFAULT_BLUE_BORDER_COLOR,
    DEFAULT_SILVER_BORDER_COLOR,
    DEFAULT_ALLOW_INLINE_TAGS,
    DEFAULT_RANDOMIZE_NOTIFICATION_TITLES,
    DEFAULT_INLINE_LOOKUP_URL_STRICT_MODE,
    DEFAULT_INLINE_LOOKUP_CSS_FOUND,
    DEFAULT_INLINE_LOOKUP_CSS_DELETED,
    DEFAULT_INLINE_LOOKUP_CSS_MIXED,
    DEFAULT_INLINE_LOOKUP_CSS_HIGHLIGHT,
    DEFAULT_INLINE_LOOKUP_CSS_ANCHOR,
    DEFAULT_INLINE_LOOKUP_CSS_SUBSCRIBED,
    DEFAULT_AUTOCOOKIES_SHUTUP,
    DEFAULT_WARN_CLOUDFLARE_COOKIES,
    DEFAULT_SAVE_VALUES_IN_SEQUENTIAL_TAGGER,
    DEFAULT_SNOW,
    DEFAULT_SAKURA,
    DEFAULT_LIVE2D_INTERACTION,
    DEFAULT_SENT_URL_FEEDBACK,
    DEFAULT_API_CRED_AUTOFILL,
    DEFAULT_DO_NOT_SYNC_CURRENT_CLIENT,
    DEFAULT_COOKIE_BLACKLIST,
    DEFAULT_COOKIE_WHITELIST,
    DEFAULT_PIXIV_WORK_DISCOVERY_QUEUE_ARTIST_BLACKLIST,
    DEFAULT_INLINE_LOOKUP_BLACKLIST,
    DEFAULT_INLINE_LOOKUP_PAGE_BLACKLIST,
    DEFAULT_INLINE_LOOKUP_PAGE_WHITELIST,
    DEFAULT_DISABLE_INLINE_LINKS_4CHAN,
    DEFAULT_DISABLE_INLINE_LINKS_KOHLCHAN,
    DEFAULT_DISABLE_INLINE_LINKS_8CHAN,
    DEFAULT_DISABLE_INLINE_LINKS_SHAMIKOOO,
    DEFAULT_DISABLE_THEME_RANDOMIZATION,
    DEFAULT_INLINE_LOOKUP_URL_REPLACEMENTS,
    DEFAULT_SERVICE_KEY_MAPPINGS,
    DEFAULT_DO_NOT_SYNC_SERVICE_KEY_MAPPINGS,
    DEFAULT_SUB_ASK_FOR_START_PAUSED,
    DEFAULT_SUB_ASK_FOR_CHECK_INTERVAL,
    DEFAULT_SUB_ASK_FOR_ADDITIONAL_TAGS,
    DEFAULT_SUB_ASK_FOR_ABORT_AFTER,
    DEFAULT_SUB_DEFAULT_START_PAUSED,
    DEFAULT_SUB_DEFAULT_CHECK_INTERVAL,
    DEFAULT_SUB_DEFAULT_ADDITIONAL_TAGS,
    DEFAULT_SUB_DEFAULT_ABORT_AFTER,
    DEFAULT_DO_NOT_SYNC,
    DEFAULT_INLINE_ICONS,
    DEFAULT_LIMITED_INLINE_ICONS,
    DEFAULT_INLINE_ICONS_PAGE_WHITELIST,
    DEFAULT_INLINE_ICONS_PAGE_BLACKLIST,
    DEFAULT_INLINE_ICONS_WHITELIST,
    DEFAULT_INLINE_ICONS_BLACKLIST,
    DEFAULT_INLINE_ICONS_STYLESHEET,
    DEFAULT_INLINE_ICONS_MIN_WIDTH,
    DEFAULT_INLINE_ICONS_MIN_HEIGHT,
    DEFAULT_MENU_CONFIG,
    TAG_SHORTHAND_SEPARATOR,
    DEFAULT_MY_TAGS,
    SEND_TAB_CONTEXTS,
    COPY_LINKS_CONTEXTS,
    OPEN_LINKS_CONTEXTS,
    SEND_TO_HYDRUS_CONTEXTS,
    REGULAR_DOWNLOAD_CONTEXTS,
    SIMPLE_LOOKUP_CONTEXTS,
    IQDB_SAUCENAO_CONTEXTS,
    SWITCH_CLIENT_CONTEXTS,
    SET_USER_AGENT_CONTEXTS,
    CLOSE_KNOWN_TABS_CONTEXTS,
    TOGGLE_INLINE_CONTEXTS,
    COOKIES_CONTEXTS,
    ADD_SUBSCRIPTION_CONTEXTS,
    ALL_CONTEXTS,
    CONTEXTMENU_CONTEXTS,
    SEND_URLS_FROM_CURRENT_PAGE_CONTEXTS,
    action_to_contexts,
    extension_prefix,
    processUrlReplacements,
    getUrlsWithReplacements,
    elementFromStr,
    getActualContexts,
    replaceAll,
    escapeRegExp,
    is_valid_url_for_lookup,
    hc_storage_get,
    hc_storage_set,
    FetchXMLHttpRequest,
    extractApiErrorMessage,
    apiErrorDetails,
    hcRequest,
    mergeHydownloaderFileStatusResults,
    fileStatusLookup,
    fileStatusLookupWithMultipleUrls,
    urlInfoLookup,
    urlInfoLookupWithMultipleUrls,
    extractDatabaseStatus,
    withCurrentClientCredentials,
    format_params,
    get_div_bkg_image,
    arr_intersection,
    get_random_id,
    recreate_menus,
    isMenuDisabled,
    isMenuHidden,
    getMultiItemConfig,
    lengthInUtf8Bytes,
    ready,
});
