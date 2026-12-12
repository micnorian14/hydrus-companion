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

/**
 * Gets the HTML of the user's selection
 * From: https://github.com/savdb/Get-selected-text
 */
function getSelectionHTML() {
    try {
        var userSelection;
        if (window.getSelection) {
            // W3C Ranges
            userSelection = window.getSelection();
            // Get the range:
            if (userSelection.getRangeAt)
                var range = userSelection.getRangeAt(0);
            else {
                var range = document.createRange();
                range.setStart(userSelection.anchorNode, userSelection.anchorOffset);
                range.setEnd(userSelection.focusNode, userSelection.focusOffset);
            }
            // And the HTML:
            var clonedSelection = range.cloneContents();
            var div = document.createElement('div');
            div.appendChild(clonedSelection);
            return div.innerHTML;
        } else if (document.selection) {
            // Explorer selection, return the HTML
            userSelection = document.selection.createRange();
            return userSelection.htmlText;
        } else {
            return '';
        }
    } catch (err) {
        console.log(err);
        return '';
    }
}

function bringBackDefault(event) {
  event.returnValue = true;
  event.stopPropagation && event.stopPropagation();
}

function restoreRightClick() {
  let elements = document.getElementsByTagName("*");
  for(let id = 0; id < elements.length; ++id) {
    elements[id].addEventListener("contextmenu", bringBackDefault, true);
  }
}

let waitingForCredentialsFillIn = false;
let fillInDisabled = false;
let blacklist = [];
let iconBlacklist = [];
let iconWhitelist = [];
let urlReplacements = [];
let customCSSFound = '';
let customCSSDeleted = '';
let customCSSMixed = '';
let customCSSDeletedDupe = '';
let customCSSMixedDupe = '';
let customCSSHighlight = '';
let customCSSAnchor = '';
let customCSSSubscribed = '';
let currentHoveredLink = '';
let currentHoveredImage = '';
let sentURLFeedback = false;
let currReqs = 0;
let iconMinWidth = 36;
let iconMinHeight = 36;
let limit = 50;
let allowOpacity = false;
let allowBorders = false;
let inlineLookupStrict = false;
let redBorderColor;
let redBorderColorDupe;
let greenBorderColor;
let yellowBorderColor;
let yellowBorderColorDupe;
let blueBorderColor;
let silverBorderColor;
let opacity;
let networkTimeout;
let inlineLookupTempDisabled = false;
let inlineIconsTempDisabled = false;
let pixivWorkDiscoveryQueueArtistIds,
    pixivWorkDiscoveryQueueRootNodeObserver,
    pixivWorkDiscoveryQueueWorkNodeObserver
let noLinks_4chan = false;
let noLinks_kohlchan = false;
let noLinks_8chan = false;
let noLinks_shamikooo = false;
let inlineIconData = [];
let anchorCounter = 0;

const INLINE_LOOKUP_CACHE_TTL_MINUTES = 5;
const inlineLookupCache = Object.create(null);

function addToInlineLookupCache(key, value) {
  inlineLookupCache[key] = {
    value,
    expiresAt: Date.now() + INLINE_LOOKUP_CACHE_TTL_MINUTES * 60 * 1000
  };
}

function checkInlineLookupCache(key) {
  const entry = inlineLookupCache[key];
  if (!entry) return null;

  if (Date.now() > entry.expiresAt) {
    delete inlineLookupCache[key];
    return null;
  }

  return entry.value;
}

// ---------------------------------------------------------------------------
// Observer-based page scanning (replaces the old 1250 ms / 100 ms polling loops)
//
// Inline lookups and inline icons used to re-scan the whole page every 1250 ms
// forever. Instead, a single MutationObserver watches the document (and every
// open shadow root) and triggers a debounced scan only when new elements show
// up or link/image URLs change. Idle pages cost nothing; busy pages are never
// scanned more often than the old polling interval.
// ---------------------------------------------------------------------------
const HC_SCAN_DEBOUNCE_MS = 250;
const HC_SCAN_MAX_WAIT_MS = 1250;
const HC_DEFERRED_RETRY_MIN_MS = 1250;
const HC_DEFERRED_RETRY_MAX_MS = 10000;
const HC_QUEUE_RETRY_MS = 100;
const HC_OBSERVER_OPTIONS = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href', 'src', 'srcset', 'data-raw']
};

const hcScanTasks = new Set();
const hcShadowRoots = [];
const hcShadowRootSet = new WeakSet();
let hcObserver = null;
let hcScanTimer = 0;
let hcFirstPendingAt = 0;
let hcIconsDeferred = false;
let hcDeferredTimer = 0;
let hcDeferredDelay = HC_DEFERRED_RETRY_MIN_MS;
let hcQueueRetryTimer = 0;
let hcIconStylesheetText = '';

// False once the extension has been reloaded/updated and this content script is orphaned.
function hcExtensionContextAlive() {
    try {
        return !!(chrome.runtime && chrome.runtime.id);
    } catch (e) {
        return false;
    }
}

// Nodes the extension itself inserts; their insertion must not trigger another scan.
function hcIsOwnNode(node) {
    return node.nodeType === Node.ELEMENT_NODE && (
        node.classList.contains('hydrus-icon-container') ||
        node.classList.contains('hydrus-icon-wrapper') ||
        node.hasAttribute('data-hydrus-own'));
}

function hcPruneShadowRoots() {
    for (let i = hcShadowRoots.length - 1; i >= 0; i--) {
        const host = hcShadowRoots[i].host;
        if (!host || !host.isConnected) {
            hcShadowRootSet.delete(hcShadowRoots[i]);
            hcShadowRoots.splice(i, 1);
        }
    }
}

function hcAddShadowRoot(root) {
    if (hcShadowRootSet.has(root)) return;
    hcShadowRootSet.add(root);
    hcShadowRoots.push(root);
    if (hcObserver) hcObserver.observe(root, HC_OBSERVER_OPTIONS);
    hcDiscoverShadowRoots(root);
}

// Find open shadow roots (closed ones are not reachable from extensions) below a node.
function hcDiscoverShadowRoots(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    if (root.nodeType === Node.ELEMENT_NODE && root.shadowRoot) hcAddShadowRoot(root.shadowRoot);
    for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) hcAddShadowRoot(el.shadowRoot);
    }
}

// querySelectorAll over the document plus all known open shadow roots.
function hcQueryAllDeep(selector) {
    const results = Array.from(document.querySelectorAll(selector));
    hcPruneShadowRoots();
    for (const root of hcShadowRoots) {
        for (const el of root.querySelectorAll(selector)) results.push(el);
    }
    return results;
}

// Inline icon CSS lives in document.head, which does not reach into shadow trees.
function hcEnsureIconStyle(root) {
    if (!hcIconStylesheetText || !root || root === document) return;
    for (const child of root.children) {
        if (child.tagName === 'STYLE' && child.getAttribute('data-hydrus-own') === 'icon-style') return;
    }
    const style = document.createElement('style');
    style.setAttribute('data-hydrus-own', 'icon-style');
    style.textContent = hcIconStylesheetText;
    root.appendChild(style);
}

function hcOnMutations(mutations) {
    if (!hcExtensionContextAlive()) {
        hcStopWatching();
        return;
    }
    let relevant = false;
    for (const mutation of mutations) {
        if (mutation.type === 'attributes') {
            if (!hcIsOwnNode(mutation.target)) relevant = true;
        } else {
            for (const node of mutation.addedNodes) {
                if (node.nodeType === Node.ELEMENT_NODE && !hcIsOwnNode(node)) {
                    relevant = true;
                    break;
                }
            }
        }
        if (relevant) break;
    }
    if (relevant) hcScheduleScan();
}

// Debounced, but guaranteed to run at least every HC_SCAN_MAX_WAIT_MS while the page keeps changing.
function hcScheduleScan(delay = HC_SCAN_DEBOUNCE_MS) {
    if (!hcObserver) return;
    const now = Date.now();
    if (!hcFirstPendingAt) hcFirstPendingAt = now;
    clearTimeout(hcScanTimer);
    const wait = Math.max(0, Math.min(delay, hcFirstPendingAt + HC_SCAN_MAX_WAIT_MS - now));
    hcScanTimer = setTimeout(hcRunScan, wait);
}

function hcRunScan() {
    hcScanTimer = 0;
    hcFirstPendingAt = 0;
    if (!hcExtensionContextAlive()) {
        hcStopWatching();
        return;
    }
    // Shadow roots can be attached after their host was inserted (e.g. custom element upgrades).
    hcPruneShadowRoots();
    hcDiscoverShadowRoots(document);
    for (const root of hcShadowRoots.slice()) hcDiscoverShadowRoots(root);
    for (const task of hcScanTasks) {
        try {
            task();
        } catch (error) {
            console.warn('Hydrus Companion: inline scan failed', error);
        }
    }
}

function hcStartWatching() {
    if (hcObserver) return;
    hcObserver = new MutationObserver(hcOnMutations);
    hcObserver.observe(document, HC_OBSERVER_OPTIONS);
    hcDiscoverShadowRoots(document);
    // SPA navigations that swap content without many DOM insertions
    window.addEventListener('popstate', hcOnNavigation);
    window.addEventListener('hashchange', hcOnNavigation);
    // Images/videos that had no size yet when first scanned (inline icons need a size)
    document.addEventListener('load', hcOnMediaLoaded, true);
    document.addEventListener('loadedmetadata', hcOnMediaLoaded, true);
}

function hcStopWatching() {
    if (hcObserver) hcObserver.disconnect();
    hcObserver = null;
    clearTimeout(hcScanTimer);
    clearTimeout(hcDeferredTimer);
    clearTimeout(hcQueueRetryTimer);
    hcScanTimer = hcDeferredTimer = hcQueueRetryTimer = 0;
    hcShadowRoots.length = 0;
    window.removeEventListener('popstate', hcOnNavigation);
    window.removeEventListener('hashchange', hcOnNavigation);
    document.removeEventListener('load', hcOnMediaLoaded, true);
    document.removeEventListener('loadedmetadata', hcOnMediaLoaded, true);
}

function hcOnNavigation() {
    hcScheduleScan();
}

function hcOnMediaLoaded(event) {
    if (!hcIconsDeferred) return;
    const target = event.target;
    if (target && (target.tagName === 'IMG' || target.tagName === 'VIDEO')) hcScheduleScan();
}

// Register a scan function: run it now, and again whenever the page changes.
function hcRegisterScanTask(task) {
    hcScanTasks.add(task);
    hcStartWatching();
    task();
}

// Re-run all scan tasks soon (used after toggles/refreshes clear the DONE markers).
function hcRequestRescan() {
    hcScheduleScan(0);
}

// Called at the end of each inline icon pass. Elements that had no size yet are retried
// with a backoff, so a permanently hidden image does not keep the page busy.
function hcAfterIconScan() {
    if (!hcIconsDeferred) {
        hcDeferredDelay = HC_DEFERRED_RETRY_MIN_MS;
        return;
    }
    if (hcDeferredTimer || !hcObserver) return;
    hcDeferredTimer = setTimeout(() => {
        hcDeferredTimer = 0;
        if (!hcExtensionContextAlive()) {
            hcStopWatching();
            return;
        }
        do_inline_icons();
    }, hcDeferredDelay);
    hcDeferredDelay = Math.min(hcDeferredDelay * 2, HC_DEFERRED_RETRY_MAX_MS);
}

function hcScheduleQueueRetry() {
    if (hcQueueRetryTimer) return;
    hcQueueRetryTimer = setTimeout(() => {
        hcQueueRetryTimer = 0;
        if (hcExtensionContextAlive()) process_lookup_queue();
    }, HC_QUEUE_RETRY_MS);
}

const pixivWorkDiscoveryQueueWorkNodeObserverCallback = (mutationsList, observer) => {
    for (const mutation of mutationsList) {
        if (mutation.type === 'childList') {
            removeBlacklistedPixivWorkDiscoveryQueueWorks(mutation.addedNodes);
        }
    }
};

const pixivWorkDiscoveryQueueRootNodeObserverCallback = (mutationsList, observer) => {
    for (const mutation of mutationsList) {
        if (mutation.type === 'childList') {
            pixivWorkDiscoveryQueueRootNodeObserver.disconnect();

            pixivWorkDiscoveryQueueWorkNodeObserver = new MutationObserver(
                pixivWorkDiscoveryQueueWorkNodeObserverCallback
            );
            pixivWorkDiscoveryQueueWorkNodeObserver.observe(
                document.querySelector('.gtm-illust-recommend-zone'),
                { childList: true }
            );

            // Initially remove already existing work nodes before the observer
            // was mounted that need to be blacklisted
            removeBlacklistedPixivWorkDiscoveryQueueWorks(
                document.querySelectorAll('.gtm-illust-recommend-zone > div')
            );
        }
    }
};

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError);
    }
    if (request.what == "getSelection") {
        var selection = getSelectionHTML();
        sendResponse({
            body: selection,
            url: window.location.href,
            subject: document.title
        });
    } else if (request.what == "getHoveredLink") {
        //console.log("Responding with current hovered link:"+currentHoveredLink);
        sendResponse({
            hoveredLink: currentHoveredLink
        });
    } else if (request.what == "getHoveredImage") {
        sendResponse({
            hoveredImage: currentHoveredImage
        });
    } else if (request.what == "alert") {
        window.alert(request.text);
        sendResponse({
            result: true
        });
    } else if (request.what == "doPhilomenaSearch") {
        do_philomena_search(request.url);
    } else if (request.what == "doKheinaSearch") {
        do_kheina_search(request.url);
    } else if (request.what == "highlightURL") {
        if(sentURLFeedback) {
            highlight_url(request.url);
        }
    } else if (request.what == "restoreRightClick") {
      restoreRightClick();
    } else if (request.what == "confirm") {
        sendResponse({
            result: window.confirm(request.text)
        });
    } else if (request.what == "prompt") {
        sendResponse({
            result: window.prompt(request.text, request.defaultText)
        });
    } else if (request.what == "urlsFromPageSource") {
        sendResponse({
            urls: urls_from_page_source(request.regex)
        });
        return true;
    } else if (request.what == "toggleInlineLookup") {
        if(request.hasOwnProperty('state')) {
            inlineLookupTempDisabled = !request.state;
        } else {
            inlineLookupTempDisabled = !inlineLookupTempDisabled;
        }
        tempToggleInlineLookup();
    } else if (request.what == "toggleInlineIcons") {
        if(request.hasOwnProperty('state')) {
            inlineIconsTempDisabled = !request.state;
        } else {
            inlineIconsTempDisabled = !inlineIconsTempDisabled;
        }
        tempToggleInlineIcons();
    } else if (request.what == "refreshInlineLookup") {
        hcQueryAllDeep("[data-hydrus-orig-style]").forEach(elem => {
            elem.style.cssText = elem.dataset.hydrusOrigStyle
        });
        hcQueryAllDeep("[data-hydrus]").forEach(elem => elem.removeAttribute("data-hydrus"));
        hcQueryAllDeep("[data-hydrus-inline-lookup-style]").forEach(elem => elem.removeAttribute("data-hydrus-inline-lookup-style"));
        hcRequestRescan();
    } else if (request.what == "refreshInlineIcons") {
        removeAllActionIcons();
        do_inline_icons();
    } else if (request.what == "getTagPageData") { //prompt/confirm are not available in the background service worker, so this runs in the content script
        var a = request.action;
        var res = {};
        var service_names_to_tags = {};
        if (a.hasOwnProperty('tags')) service_names_to_tags = a.tags;
        if (a.hasOwnProperty('ask_tags')) {
            let myTags = request.MyTagList;
            let tagShorthands = {};
            myTags.forEach(tag => {
                if (tag === TAG_SHORTHAND_SEPARATOR) return;
                let parts = tag.split(',', 2);
                if (parts.length === 2) {
                    let shorthand = parts[0].trim();
                    let fullTag = parts[1].trim();
                    tagShorthands[shorthand] = fullTag;
                }
            });
            for (var i = 0; i < a['ask_tags'].length; i++) {
                var services = a['ask_tags'][i].join(", ");
                const default_str = a.hasOwnProperty('ask_tags_defaults') ? a['ask_tags_defaults'][i] : '';
                let tagsDisplayText = '. Shorthands:\n' + myTags.map((tag) => {
                    if (tag === TAG_SHORTHAND_SEPARATOR) {
                        return '─────────────────────────────────────';
                    }
                    let parts = tag.split(',', 2);
                    if (parts.length === 2) {
                        let shorthand = parts[0].trim();
                        let fullTag = parts[1].trim();
                        return `${shorthand} → ${fullTag}`;
                    }
                    return tag.trim();
                }).join('\n');
                if(Object.keys(tagShorthands).length == 0) {
                    tagsDisplayText = ':'
                }
                var msg = `Tags separated by '${request.TagInputSeparator}' for service${a['ask_tags'][i].length < 2 ? "" : "s"} '${services}'` + tagsDisplayText;
                var res_ = window.prompt(msg, default_str);
                if (res_ !== null && res_ !== undefined) {
                    let inputTags = res_.split(request.TagInputSeparator);
                    let processedTags = [];
                    for (let k = 0; k < inputTags.length; k++) {
                        let inputTag = inputTags[k].trim();
                        if (inputTag === '') continue;
                        if (tagShorthands.hasOwnProperty(inputTag)) {
                            processedTags.push(tagShorthands[inputTag]);
                        } else {
                            processedTags.push(inputTag);
                        }
                    }
                    for (var j = 0; j < a['ask_tags'][i].length; j++) {
                        if (!service_names_to_tags.hasOwnProperty(a['ask_tags'][i][j])) service_names_to_tags[a['ask_tags'][i][j]] = [];
                        for (let k = 0; k < processedTags.length; k++) {
                            service_names_to_tags[a['ask_tags'][i][j]].push(processedTags[k].trim());
                        }
                    }
                } else {
                    sendResponse({
                        res: null
                    });
                    return;
                };
            }
        }
        var always_add_tags = request.AlwaysAddTags.split(request.TagInputSeparator);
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
                    sendResponse({
                        res: null
                    });
                    return;
                }
            } else if (a.target_page == "name") {
                res.destination_page_name = a.target_page_name;
            } else if (a.target_page == "template") {
                res.destination_page_name = a.target_page_name.replaceAll("[%hostname%]", window.location.hostname);
            }
        } else if (request.DefaultPage != "") {
            res.destination_page_name = request.DefaultPage;
        }
        if (a.hasOwnProperty('show_destination_page')) res.show_destination_page = a.show_destination_page;
        if (a.hasOwnProperty('add_siblings_and_parents')) res.add_siblings_and_parents = a.add_siblings_and_parents;
        sendResponse({
            res: res
        });
    }
});

document.addEventListener('mouseover', function(event) {
    var hoveredEl = event.target;
    var parentStepCount = 0;
    while (hoveredEl.tagName !== 'A' && parentStepCount < 50) {
        if (hoveredEl != null) hoveredEl = hoveredEl.parentElement;
        parentStepCount++;
        if (hoveredEl == null || !('tagName' in hoveredEl) || hoveredEl.tagName == 'BODY') {
            currentHoveredLink = '';
            break;
        }
    }
    if (hoveredEl == null || !('tagName' in hoveredEl) || hoveredEl.tagName !== 'A') {} else {
        currentHoveredLink = hoveredEl.href;
    }

    hoveredEl = event.target;
    parentStepCount = 0;
    while (!(hoveredEl.tagName == 'IMG' || hoveredEl.tagName == 'VIDEO') && parentStepCount < 50) {
        if (hoveredEl != null) hoveredEl = hoveredEl.parentElement;
        parentStepCount++;
        if (hoveredEl == null || !('tagName' in hoveredEl) || hoveredEl.tagName == 'BODY') {
            currentHoveredImage = '';
            break;
        }
    }

    if (hoveredEl == null || !('tagName' in hoveredEl) || !(hoveredEl.tagName == 'IMG' || hoveredEl.tagName == 'VIDEO')) {} else {
        currentHoveredImage = hoveredEl.src;
    }
});

function appendToStyle(element, css, transient = false) {
    if(!element.matches('[data-hydrus-orig-style]')) element.dataset.hydrusOrigStyle = element.style.cssText;
    if(!(element.matches('[data-hydrus-inline-lookup-style]') && element.dataset.hydrusInlineLookupStyle.indexOf(css) != -1)) {
        element.style.cssText = element.style.cssText+';'+css;
        if(!transient) element.dataset.hydrusInlineLookupStyle = element.dataset.hydrusInlineLookupStyle+';'+css;
    }
}

function tempToggleInlineLookup()
{
    if(inlineLookupTempDisabled) {
        hcQueryAllDeep("[data-hydrus-orig-style]").forEach(elem => {
            elem.style.cssText = elem.dataset.hydrusOrigStyle;
        });
    }
    else {
        hcQueryAllDeep("[data-hydrus-inline-lookup-style]").forEach(elem => {
            elem.style.cssText = elem.style.cssText+';'+elem.dataset.hydrusInlineLookupStyle;
        });
        hcRequestRescan();
    }
}

function tempToggleInlineIcons()
{
    if(inlineIconsTempDisabled) {
        removeAllActionIcons();
    }
    else {
        do_inline_icons();
    }
}

function applyInlineLookupResult(dbStatus, element) {
    let inDB = dbStatus[0];
    let deleted = dbStatus[1];
    let anchorFound = dbStatus[2];
    let inHyDownloaderDB = dbStatus[3];
    let subscribed = dbStatus[4];
    let deletedDupe = dbStatus[5];
    if(!inDB && !deleted) inDB = inHyDownloaderDB;
    let noCustomStyling = false;
    if (subscribed) {
        if (customCSSSubscribed.length > 0) {
            appendToStyle(element, customCSSSubscribed);
        } else {
            noCustomStyling = true;
            if (allowBorders) appendToStyle(element, `border-color:${silverBorderColor} !important`);
        }
    } else if (inDB && !deleted) {
        if (customCSSFound.length > 0) {
            appendToStyle(element, customCSSFound);
        } else {
            noCustomStyling = true;
            if (allowBorders) appendToStyle(element, `border-color:${greenBorderColor} !important`);
        }
    } else if(!inDB && deleted) {
        if(deletedDupe) {
          if (customCSSDeletedDupe.length > 0) {
              appendToStyle(element, customCSSDeletedDupe);
          } else {
              noCustomStyling = true;
              if (allowBorders) appendToStyle(element, `border-color:${redBorderColorDupe} !important`);
          }
        } else {
          if (customCSSDeleted.length > 0) {
              appendToStyle(element, customCSSDeleted);
          } else {
              noCustomStyling = true;
              if (allowBorders) appendToStyle(element, `border-color:${redBorderColor} !important`);
          }
        }
    } else if(inDB && deleted) {
        if(deletedDupe) {
          if (customCSSMixedDupe.length > 0) {
              appendToStyle(element, customCSSMixedDupe);
          } else {
              noCustomStyling = true;
              if (allowBorders) appendToStyle(element, `border-color:${yellowBorderColorDupe} !important`);
          }
        } else {
          if (customCSSMixed.length > 0) {
              appendToStyle(element, customCSSMixed);
          } else {
              noCustomStyling = true;
              if (allowBorders) appendToStyle(element, `border-color:${yellowBorderColor} !important`);
          }
        }
    } else if(anchorFound) {
        if (customCSSAnchor.length > 0) {
            appendToStyle(element, customCSSAnchor);
        } else {
            noCustomStyling = true;
            if (allowBorders) appendToStyle(element, `border-color:${blueBorderColor} !important`);
        }
    }
    if (noCustomStyling) {
        if (allowOpacity) appendToStyle(element, `opacity:${opacity} !important`);
        if (allowBorders) {
            appendToStyle(element, `border-style:dashed !important;border-width:3px !important`);
        }
    }
}

function hydrus_url_lookup(api, apiurl, apikey, url, element, norepl = false) {
    if (!is_valid_url_for_lookup(url, inlineLookupStrict)) {
        currReqs--;
        return;
    }

    for(let i = 0; i < blacklist.length; i++) {
        if(blacklist[i].test(url)) {
            currReqs--;
            return;
        }
    }

    if(!norepl) {
        let replacedUrls = getUrlsWithReplacements(url, urlReplacements);
        for(let i = 1; i < replacedUrls.length; ++i) {
          currReqs++;
          hydrus_url_lookup(api, apiurl, apikey, replacedUrls[i], element, true);
        }
    }

    let cachedDbStatus = checkInlineLookupCache(url);
    if(cachedDbStatus !== null) {
        applyInlineLookupResult(cachedDbStatus, element);
    } else {
        chrome.runtime.sendMessage({
                what: "fileStatusLookup",
                api: api,
                url: url,
                apiurl: apiurl,
                apikey: apikey,
                timeout: networkTimeout,
                no_replacements: true
            },
            function(response) {
                if (chrome.runtime.lastError || response === undefined) return; // extension reloaded or worker unavailable
                let dbStatus = extractDatabaseStatus(api, response);
                addToInlineLookupCache(url, dbStatus);
                applyInlineLookupResult(dbStatus, element);
            });
    }
    element.dataset.hydrus = 'DONE';
    currReqs--;
}

var lookupQueue = [];

function queue_for_lookup(url, element) {
    lookupQueue.push([url, element]);
}

function process_lookup_queue() {
    if(inlineLookupTempDisabled) return;
    if (lookupQueue.length > 0 && currReqs < limit) {
        withCurrentClientCredentials(function(items) {
            while (lookupQueue.length > 0 && currReqs < limit) {
                var currItem = lookupQueue.shift();
                currReqs++;
                hydrus_url_lookup(items.PrimaryAPI, items.PrimaryURL, items.PrimaryKey, currItem[0], currItem[1]);
            }
            if (lookupQueue.length > 0) hcScheduleQueueRetry();
        });
    } else if (lookupQueue.length > 0) {
        hcScheduleQueueRetry();
    }
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError);
    }
}

function isFragmentOnlyAnchor(anchor) {
    const rawHref = anchor.getAttribute('href');
    return rawHref !== null && rawHref.trim().startsWith('#');
}

function highlight_if_match(element_url, element, target_url) {
    if(target_url == element_url) {
        if(customCSSHighlight.length > 0) {
            appendToStyle(element, customCSSHighlight);
        } else {
        appendToStyle(element, `border-style:dashed !important;border-width:3px !important`);
        element.style.borderColor = "";
        appendToStyle(element, `border-color: orange !important`, true);
        setTimeout(() => {
            element.style.borderColor = "";
            appendToStyle(element, `border-color: black !important`, true);
            setTimeout(() => {
                element.style.borderColor = "";
                appendToStyle(element, `border-color: orange !important`, true);
                setTimeout(() => {
                    element.style.borderColor = "";
                    appendToStyle(element, `border-color: black !important`, true);
                    setTimeout(() => {
                        element.style.borderColor = "";
                        appendToStyle(element, `border-color: orange !important`, true);
                        setTimeout(() => {
                            element.style.borderColor = "";
                            appendToStyle(element, `border-color: black !important`, true);
                            setTimeout(() => {
                                appendToStyle(element, `border-color:orange !important`);
                                if (allowOpacity) appendToStyle(element, `opacity:${opacity} !important`);
                            }, 250);
                        }, 250);
                    }, 250);
                }, 250);
            }, 250);
        }, 250);
        }
    }
}

function highlight_url(url) {
    const pixiv = window.location.href.indexOf('pixiv.net') != -1;
    const deviantart = window.location.href.indexOf('deviantart.com') != -1;
    const cien = window.location.href.indexOf('ci-en.dlsite') != -1;
    if(!pixiv) {
        hcQueryAllDeep("img").forEach(elem => {
                if (elem.parentNode.tagName != "A") {
                    if(cien && elem.hasAttribute('data-raw')) {
                        highlight_if_match(elem.getAttribute("data-raw"), elem, url);
                    } else {
                        highlight_if_match(elem.src, elem, url);
                    }
            }
        });
    }
    if(deviantart) {
      hcQueryAllDeep("section").forEach(elem => {
        [...elem.children].forEach(e => {
          if (e.tagName == "A") {
            highlight_if_match(e.href, elem, url);
          }
        });
      });
    }
    hcQueryAllDeep("a").forEach(elem => {
            var children_found = false;
            var href = elem.href;
            [...elem.children].forEach(child => {
                    if (child.tagName == "IMG") {
                        children_found = true;
                        highlight_if_match(child.src, child, url);
                        highlight_if_match(href, child, url);
                    } else if (child.tagName == "DIV") {
                        if (pixiv) {
                            if (child.matches(':first-child') && !child.classList.contains('page-count')) {
                                children_found = true;
                                highlight_if_match(href, child, url);
                            }
                        }
                        var bkgname = get_div_bkg_image(elem);
                        if (bkgname != "") {
                            children_found = true;
                            highlight_if_match(bkgname, child, url);
                            highlight_if_match(href, child, url);
                        }
                    }
            });
            if (!children_found) {
                highlight_if_match(href, elem, url);
            }
    });
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError);
    }
}

function removeAllActionIcons() {
    const elements = hcQueryAllDeep(`.hydrus-icon-wrapper`);
    elements.forEach(el => {
        const firstChild = el.firstElementChild;
        if (!firstChild) return;
        el.replaceWith(firstChild);
    });
    const attrName = "data-hydrus-icons";
    hcQueryAllDeep(`[${attrName}]`).forEach(el => { el.removeAttribute(attrName); });
    hcQueryAllDeep('.hydrus-icon-container').forEach(el => el.remove());
}

// return false if element is not yet ready for processing
function addActionIcons(href, element, non_link_media) {
    if(href === null || href === undefined || href === '' || href.startsWith('blob:')) return true;

    if(iconWhitelist.length > 0) {
        let matched = false;
        for(let i = 0; i < iconWhitelist.length; i++) {
            if(iconWhitelist[i].test(href)) {
                matched = true;
                break;
            }
        }
        if(!matched) return true;
    }
    for(let i = 0; i < iconBlacklist.length; i++) {
        if(iconBlacklist[i].test(href)) {
            return true;
        }
    }

    let rect = element.getBoundingClientRect();
    if(rect.width == 0 && rect.height == 0) {
        hcIconsDeferred = true;
        return false; // image not yet loaded, process later!
    }
    if(rect.width < iconMinWidth || rect.height < iconMinHeight) return true;

    //Wrapper-based solution: put a wrapper around the element, add the icon container to the wrapper and use position absolute within the wrapper
    //The problem with this is that inserting the wrapper can fuck up styling (e.g. on rule34.xxx)
    //const wrapper = document.createElement("div");
    //wrapper.classList.add("hydrus-icon-wrapper");
    //wrapper.dataset.hydrusIcons = 'DONE';
    //wrapper.dataset.hydrus = 'DONE';

    // Insert the wrapper before the element in the DOM
    //element.parentNode.insertBefore(wrapper, element);
    //wrapper.appendChild(element);  // Move element inside wrapper

    // CSS anchor solution, no need to insert a wrapper element
    let anchorName = element.style.getPropertyValue("anchor-name");
    if(anchorName === '') anchorName = `--hydrus-icon-anchor-${anchorCounter++}`;
    element.style.setProperty("anchor-name", anchorName);

    const iconContainer = document.createElement("div");
    iconContainer.classList.add("hydrus-icon-container");
    iconContainer.style.setProperty('position-anchor', anchorName);

    for(const data of inlineIconData) {
        if(non_link_media && data.where == 'link' || !non_link_media && data.where == 'non_link') continue;
        const icon = document.createElement("div");
        icon.innerText = data.title;
        ((id, href) => {
            icon.addEventListener("click", (event) => {
                event.stopPropagation();
                event.preventDefault();
                inline_link_download(id, href, []);
            });
        })(data.id, href);
        icon.classList.add('hydrus-action-icon');
        iconContainer.appendChild(icon);
    }

    element.after(iconContainer);
    const elementRoot = element.getRootNode();
    if (elementRoot !== document && elementRoot instanceof ShadowRoot) hcEnsureIconStyle(elementRoot);
    //wrapper.appendChild(iconContainer);

    return true;
}

function do_inline_icons() {
    if(inlineIconsTempDisabled) return;
    hcIconsDeferred = false;
    const pixiv = window.location.href.indexOf('pixiv.net') != -1;
    const cien = window.location.href.indexOf('ci-en.dlsite') != -1;
    hcQueryAllDeep("a").forEach(elem => {
      if (elem.dataset.hydrusIcons != 'DONE') {
            var children_found = false;
            var href = elem.href;
            [...elem.children].forEach(e => {
                if (e.dataset.hydrusIcons != 'DONE') {
                    if (e.tagName == "IMG") {
                        children_found = true;
                        if(addActionIcons(href, e, false)) e.dataset.hydrusIcons = 'DONE';
                    } else if (e.tagName == "VIDEO") {
                        children_found = true;
                        if(addActionIcons(href, e, false)) e.dataset.hydrusIcons = 'DONE';
                    } else if (e.tagName == "DIV") {
                        if (pixiv) {
                            if (e.dataset.hydrusIcons != 'DONE' && e.matches(':first-child') && !e.classList.contains('page-count')) {
                                children_found = true;
                                if(addActionIcons(href, e, false)) e.dataset.hydrusIcons = 'DONE';
                            }
                        }
                        var bkgname = get_div_bkg_image(e);
                        if (bkgname != "") {
                            children_found = true;
                            if(addActionIcons(href, e, false)) e.dataset.hydrusIcons = 'DONE';
                        }
                    }
                } else children_found = true;
            });
            if (!children_found) {
                elem.dataset.hydrusIcons = 'DONE';
            }
        }
    });
    if(!pixiv)
    {
        hcQueryAllDeep("img").forEach(elem => {
            if (elem.dataset.hydrusIcons != 'DONE') {
                if (elem.parentNode.tagName != "A") {
                    if(cien && elem.hasAttribute('data-raw')) {
                        if(addActionIcons(elem.getAttribute("data-raw"), elem, false)) elem.dataset.hydrusIcons = 'DONE';
                    } else {
                        if(addActionIcons(elem.src, elem, true)) elem.dataset.hydrusIcons = 'DONE';
                    }

                }
            }
        });
        hcQueryAllDeep("video").forEach(elem => {
            if (elem.dataset.hydrusIcons != 'DONE') {
                if (elem.parentNode.tagName != "A") {
                    if(addActionIcons(elem.src, elem, true)) elem.dataset.hydrusIcons = 'DONE';
                }
            }
        });
    }
    hcAfterIconScan();
}

function do_inline_link_lookups() {
    if(inlineLookupTempDisabled) return;
    const pixiv = window.location.href.indexOf('pixiv.net') != -1;
    const deviantart = window.location.href.indexOf('deviantart.com') != -1;
    const cien = window.location.href.indexOf('ci-en.dlsite') != -1;
    if(!pixiv) {
        hcQueryAllDeep("img").forEach(elem => {
            if (elem.dataset.hydrus != 'DONE') {
                if (elem.parentNode.tagName != "A") {
                    if(cien && elem.hasAttribute('data-raw')) {
                        queue_for_lookup(elem.getAttribute("data-raw"), elem);
                    } else {
                        queue_for_lookup(elem.src, elem);
                    }
                    elem.dataset.hydrus = 'DONE';
                }
            }
        });
    }
    if(deviantart) {
      hcQueryAllDeep("section").forEach(elem => {
        if (elem.dataset.hydrus != 'DONE') {
          [...elem.children].forEach(e => {
            if (e.tagName == "A" && !isFragmentOnlyAnchor(e)) {
              queue_for_lookup(e.href, elem);
            }
          });
        }
      });
    }
    hcQueryAllDeep("a").forEach(elem => {
        if (elem.dataset.hydrus != 'DONE') {
            var children_found = false;
            var href = elem.href;
            if (isFragmentOnlyAnchor(elem)) {
                elem.dataset.hydrus = 'DONE';
                return;
            }
            [...elem.children].forEach(e => {
                if (e.dataset.hydrus != 'DONE') {
                    if (e.tagName == "IMG") {
                        children_found = true;
                        queue_for_lookup(e.src, e);
                        queue_for_lookup(href, e);
                        e.dataset.hydrus = 'DONE';
                    } else if (e.tagName == "DIV") {
                        if (pixiv) {
                            if (e.dataset.hydrus != 'DONE' && e.matches(':first-child') && !e.classList.contains('page-count')) {
                                children_found = true;
                                queue_for_lookup(href, e);
                                e.dataset.hydrus = 'DONE';
                            }
                        }
                        var bkgname = get_div_bkg_image(e);
                        if (bkgname != "") {
                            children_found = true;
                            queue_for_lookup(bkgname, e);
                            queue_for_lookup(href, e);
                            e.dataset.hydrus = 'DONE';
                        }
                    }
                } else children_found = true;
            });
            if (!children_found) {
                queue_for_lookup(href, elem);
                elem.dataset.hydrus = 'DONE';
            }
        }
    });
    hcQueryAllDeep('video').forEach(elem => {
        if (elem.dataset.hydrus != 'DONE') {
            if (elem.src) {
                queue_for_lookup(elem.src, elem);
            }
            for (const source of elem.querySelectorAll('source')) {
                if (!source.src) continue;
                queue_for_lookup(source.src, elem);
            }
            elem.dataset.hydrus = 'DONE';
        }
    });
    process_lookup_queue();
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError);
    }
}

function inline_link_download(id, url, tags) {
    chrome.runtime.sendMessage({
        what: "inlineLinkDownload",
        id: id,
        url: url,
        tags: tags
    });
}

function inline_link_download_multiple(id, urls, tags) {
    chrome.runtime.sendMessage({
        what: "inlineLinkDownloadMultiple",
        id: id,
        urls: urls,
        tags: tags
    });
}

function set_up_inline_links_shamiko(id, title) {
    document.querySelectorAll("article.glass.media > figcaption").forEach(elem => {
        var u = '';
        elem.querySelectorAll(":scope > a").forEach(e => {
            if(!e.href.endsWith('#')) u = e.href;
        });
        elem.append(" ");
        let linkElem = elementFromStr('<a href="#">[' + title + ']</a>');
        linkElem.addEventListener('click', function(ev) {
            inline_link_download(id, u, []);
            ev.preventDefault();
        });
        elem.append(linkElem);
    });
}

function set_up_inline_links_4chan(id, title) {
    document.querySelectorAll(".file-info").forEach(elem => {
      try {
          var u = elem.querySelector("a:first-of-type").href;
          elem.append(" ");
          let linkElem = elementFromStr('<a href="#">[' + title + ']</a>');
          linkElem.addEventListener('click', function(ev) {
              var tags = [];
              let subj = document.querySelectorAll(".subject")[0].textContent.length;
              if (subj.length > 0) tags.push('thread:' + subj);
              inline_link_download(id, u, tags);
              ev.preventDefault();
          });
          elem.append(linkElem);
        } catch(e) {
          console.log("Error while setting up inline links", e)
        }
    });
    if (document.querySelectorAll(".file-info").length == 0) {
        document.querySelectorAll(".file").forEach(elem => {
            try {
              var u = elem.querySelector("a:first-of-type").href;
              if (u.startsWith("//")) u = "https:" + u;
              elem.append(" ");
              let linkElem = elementFromStr('<a href="#">[' + title + ']</a>');
              linkElem.addEventListener('click', function(ev) {
                  var tags = [];
                  let subj = document.querySelectorAll(".subject")[0].textContent;
                  if (subj.length > 0) tags.push('thread:' + subj);
                  inline_link_download(id, u, tags);
                  ev.preventDefault();
              }, true);
              elem.append(linkElem);
            } catch(e) {
              console.log("Error while setting up inline links", e)
            }
        });
    }
}

function set_up_inline_links_multiple_4chan(id, title) {
    document.querySelectorAll(".navLinks").forEach(elem => {
        elem.append(" ");
        let linkElem = elementFromStr('<a href="#">[' + title + ']</a>');
        linkElem.addEventListener('click', function(ev) {
            var tags = [];
            let subj = document.querySelectorAll(".subject")[0].textContent;
            if (subj.length > 0) tags.push('thread:' + subj);
            var urls = [];
            document.querySelectorAll(".file-info").forEach(e => {
                urls.push(e.querySelector("a:first-of-type").href);
            });
            if (urls.length == 0) {
                document.querySelectorAll(".file").forEach(e => {
                    var u = e.querySelector("a:first-of-type").href;
                    if (u.startsWith("//")) u = "https:" + u;
                    urls.push(u);
                });
            }
            inline_link_download_multiple(id, urls, tags);
            ev.preventDefault();
        });
        elem.append(linkElem);
    });
}

function set_up_inline_links_4plebs_desuarchive(id, title) {
    document.querySelectorAll(".thread_image_box").forEach(elem => {
        var u = elem.querySelector("a:first-of-type").href;
        elem.append(document.createElement("br"));
        let linkElem = elementFromStr('<a href="#">[' + title + ']</a>');
        linkElem.addEventListener('click', function(ev) {
            var tags = [];
            let postTitle = document.querySelectorAll("h2.post_title")[0].textContent;
            if (postTitle.length > 0) tags.push('thread:' + postTitle);
            inline_link_download(id, u, tags);
            ev.preventDefault();
        });
        linkElem.style.fontSize = "13px";
        elem.append(linkElem);
    });
}

function set_up_inline_links_4plebs_desuarchive_multiple(id, title) {
    document.querySelectorAll(".nav.pull-right").forEach(elem => {
        elem.append(" ");
        let linkElem = elementFromStr('<div><a href="#">[' + title + ']</a></div>');
        linkElem.addEventListener('click', function(ev) {
            var tags = [];
            let postTitle = document.querySelectorAll("h2.post_title")[0].textContent;
            if (postTitle.length > 0) tags.push('thread:' + postTitle);
            var urls = [];
            document.querySelectorAll(".thread_image_box").forEach(e => {
                urls.push(e.querySelector(":scope > a:first-of-type").href);
            });
            inline_link_download_multiple(id, urls, tags);
            ev.preventDefault();
        });
        elem.append(linkElem);
        elem.style.textAlign = "center";
        elem.querySelectorAll("a").forEach(e => e.style.color = 'white');
    });
}

function set_up_inline_links_8kun(id, title) {
    document.querySelectorAll(".fileinfo").forEach(elem => {
        var u = elem.querySelector(":scope > a:first-of-type").href;
        let linkElem = elementFromStr('<a href="#">[' + title + ']</a>');
        linkElem.addEventListener('click', function(ev) {
            inline_link_download(id, u, []);
            ev.preventDefault();
        });
        let uElem = elem.querySelectorAll(".unimportant")[0];
        uElem.insertAdjacentElement('beforebegin', linkElem);
        elem.querySelectorAll(".unimportant")[0].insertAdjacentElement('beforebegin', document.createElement("span"));
    });
}

function set_up_inline_links_kohl(id, title) {
    document.querySelectorAll(".uploadDetails").forEach(elem => {
        var u = elem.querySelector(":scope > a:first-of-type").href;
        if (!u.startsWith("http")) u = "https://kohlchan.net/" + u;
        let linkElem = elementFromStr('<a href="#">[' + title + ']</a>');
        linkElem.addEventListener('click', function(ev) {
            inline_link_download(id, u, []);
            ev.preventDefault();
        });
        elem.querySelectorAll(".nameLink")[0].insertAdjacentElement('beforebegin', linkElem);
        if (elem.dataset.hydrusKohl != 'DONE') {
            elem.dataset.hydrusKohl = 'DONE';
        }
    });
}

function set_up_inline_links(id, title) {
    var u = window.location.href;
    if (u.indexOf("boards.4channel.org") != -1 || u.indexOf("boards.4chan.org") != -1) {
        if(!noLinks_4chan) set_up_inline_links_4chan(id, title);
    } else if (u.indexOf("8kun.top") != -1) {
        if(!noLinks_8chan) set_up_inline_links_8kun(id, title);
    } else if (u.indexOf("kohlchan.net") != -1) {
        if(!noLinks_kohlchan) set_up_inline_links_kohl(id, title);
    } else if (u.indexOf("4plebs.org") != -1 || u.indexOf("desuarchive.org") != -1) {
        if(!noLinks_4chan) set_up_inline_links_4plebs_desuarchive(id, title);
    } else if (u.indexOf("shamik.ooo") != -1 || u.indexOf("sachik.ooo") != -1) {
        if(!noLinks_shamikooo) set_up_inline_links_shamiko(id, title);
    }
}

function set_up_inline_links_multiple(id, title) {
    var u = window.location.href;
    if (u.indexOf("boards.4channel.org") != -1 || u.indexOf("boards.4chan.org") != -1) {
        if(!noLinks_4chan) set_up_inline_links_multiple_4chan(id, title);
    } else if (u.indexOf("4plebs.org") != -1 || u.indexOf("desuarchive.org") != -1) {
        if(!noLinks_4chan) set_up_inline_links_4plebs_desuarchive_multiple(id, title);
    }
}

function startInlineLookup() {
    hcRegisterScanTask(do_inline_link_lookups);
}

function startInlineIcons() {
    getMultiItemConfig(function(MenuConfigRaw) {
        inlineIconData = [];
        let menuConfig = JSON.parse(MenuConfigRaw);
        for (let i = 0; i < menuConfig.length; i++) {
            if (isMenuDisabled(menuConfig[i])) continue;
            if (getActualContexts(menuConfig[i]).includes('inline_icon')) {
                let showWhere = 'all';
                if(menuConfig[i].hasOwnProperty('show_icon')) {
                    showWhere = menuConfig[i]['show_icon'];
                }
                if (menuConfig[i].hasOwnProperty('inline_title')) {
                    inlineIconData.push({'id': menuConfig[i]['id'], 'title': menuConfig[i]['inline_title'], 'where': showWhere});
                } else {
                    inlineIconData.push({'id': menuConfig[i]['id'], 'title': menuConfig[i]['title'], 'where': showWhere});
                }
            }
        }

        hcRegisterScanTask(do_inline_icons);
    });
}

function startPixivWorkDiscoveryQueueBlacklisting(artistIds) {
    pixivWorkDiscoveryQueueArtistIds = artistIds.trim() !== ''
        ? artistIds.split('\n').map(artistId => artistId.trim())
        : [];

    if (!pixivWorkDiscoveryQueueArtistIds.length) {
        return;
    }

    // Mount the work node observer and exit early in case the element holding
    // the work nodes already exists (race against XHR that is potentially
    // responded from browser cache)
    if (document.querySelector('.gtm-illust-recommend-zone')) {
        pixivWorkDiscoveryQueueWorkNodeObserver = new MutationObserver(
            pixivWorkDiscoveryQueueWorkNodeObserverCallback
        );
        pixivWorkDiscoveryQueueWorkNodeObserver.observe(
            document.querySelector('.gtm-illust-recommend-zone'),
            { childList: true }
        );

        // Initially remove already existing work nodes before the observer was
        // mounted that need to be blacklisted
        removeBlacklistedPixivWorkDiscoveryQueueWorks(
            document.querySelectorAll('.gtm-illust-recommend-zone > div')
        );

        return;
    }

    // If the element holding the work nodes does not yet exist, wait for it
    // to get created using another observer
    pixivWorkDiscoveryQueueRootNodeObserver = new MutationObserver(
        pixivWorkDiscoveryQueueRootNodeObserverCallback
    );
    pixivWorkDiscoveryQueueRootNodeObserver.observe(
        document.getElementById('js-mount-point-discovery'),
        { childList: true }
    );
}

function removeBlacklistedPixivWorkDiscoveryQueueWorks(workNodes) {
    for (const workNode of workNodes) {
        const artistId = workNode
            .querySelector('.gtm-illust-recommend-user-name')
            .dataset.user_id;

        if (pixivWorkDiscoveryQueueArtistIds.includes(artistId)) {
            workNode.parentNode.removeChild(workNode);
        }
    }
}

let credentialsObserver = new MutationObserver(function(mutations) {
    if(!waitingForCredentialsFillIn && !fillInDisabled)
        for(var i = 0; i < mutations.length; ++i)
            for(var j = 0; j < mutations[i].addedNodes.length; ++j) {
                if(document.getElementsByName("hydrusApiKey").length > 0 || document.getElementsByName("hydrusApiUrl").length > 0) {
                    waitingForCredentialsFillIn = true;
                    setTimeout(fillInAPICredentials, 1500)
                }
                return;
            }
});

function inline_lookup_blacklist_whitelist_check(pageUrl, rawBlacklist, rawWhitelist) {
    let whitelist = splitAndCleanRawRegexList(rawWhitelist)
    let blacklist = splitAndCleanRawRegexList(rawBlacklist)
    for(let i = 0; i < blacklist.length; i++) {
        if(blacklist[i].test(pageUrl)) {
            return false;
        }
    }
    if(whitelist.length == 0) return true;
    for(let i = 0; i < whitelist.length; i++) {
        if(whitelist[i].test(pageUrl)) {
            return true;
        }
    }
    return false;
}

function splitAndCleanRawRegexList(rawList) {
    let list = rawList.split("\n")
    let finalList = []
    for(var i = 0; i < list.length; i++) {
        let trimmed = list[i].trim();
        if(trimmed.length > 0) finalList.push(new RegExp(trimmed));
    }
    return finalList;
}

function isPixivWorkDiscoveryQueue(url) {
    const assumedDiscoveryQueueUrl = new URL(url);

    return assumedDiscoveryQueueUrl.host === 'www.pixiv.net' &&
            assumedDiscoveryQueueUrl.pathname === '/discovery';
}

ready(function() {
    hc_storage_get({
        InlineLookupLimit: DEFAULT_INLINE_LOOKUP_LIMIT,
        InlineLinkLookup: DEFAULT_INLINE_LINK_LOOKUP,
        InlineLinkContext: DEFAULT_INLINE_LINK_CONTEXT,
        InlineLinkOpacity: DEFAULT_INLINE_LINK_OPACITY,
        SentURLFeedback: DEFAULT_SENT_URL_FEEDBACK,
        AllowOpacity: DEFAULT_ALLOW_OPACITY,
        AllowBorders: DEFAULT_ALLOW_BORDERS,
        RedBorderColor: DEFAULT_RED_BORDER_COLOR,
        RedBorderColorDupe: DEFAULT_RED_BORDER_COLOR,
        GreenBorderColor: DEFAULT_GREEN_BORDER_COLOR,
        YellowBorderColor: DEFAULT_YELLOW_BORDER_COLOR,
        YellowBorderColorDupe: DEFAULT_YELLOW_BORDER_COLOR,
        BlueBorderColor: DEFAULT_BLUE_BORDER_COLOR,
        SilverBorderColor: DEFAULT_SILVER_BORDER_COLOR,
        LimitedInlineLinkLookup: DEFAULT_LIMITED_INLINE_LINK_LOOKUP,
        LimitedInlineIcons: DEFAULT_LIMITED_INLINE_ICONS,
        InlineLookupURLStrictMode: DEFAULT_INLINE_LOOKUP_URL_STRICT_MODE,
        InlineLookupCSSFound: DEFAULT_INLINE_LOOKUP_CSS_FOUND,
        InlineLookupCSSHighlight: DEFAULT_INLINE_LOOKUP_CSS_HIGHLIGHT,
        InlineLookupCSSMixed: DEFAULT_INLINE_LOOKUP_CSS_MIXED,
        InlineLookupCSSDeleted: DEFAULT_INLINE_LOOKUP_CSS_DELETED,
        InlineLookupCSSMixedDupe: DEFAULT_INLINE_LOOKUP_CSS_MIXED,
        InlineLookupCSSDeletedDupe: DEFAULT_INLINE_LOOKUP_CSS_DELETED,
        InlineLookupCSSAnchor: DEFAULT_INLINE_LOOKUP_CSS_ANCHOR,
        InlineLookupCSSSubscribed: DEFAULT_INLINE_LOOKUP_CSS_SUBSCRIBED,
        NetworkTimeout: DEFAULT_NETWORK_TIMEOUT,
        InlineLookupURLReplacements: DEFAULT_INLINE_LOOKUP_URL_REPLACEMENTS,
        InlineLookupBlacklist: DEFAULT_INLINE_LOOKUP_BLACKLIST,
        InlineLookupPageBlacklist: DEFAULT_INLINE_LOOKUP_PAGE_BLACKLIST,
        InlineLookupPageWhitelist: DEFAULT_INLINE_LOOKUP_PAGE_WHITELIST,
        InlineIconsBlacklist: DEFAULT_INLINE_ICONS_BLACKLIST,
        InlineIconsWhitelist: DEFAULT_INLINE_ICONS_WHITELIST,
        InlineIconsPageBlacklist: DEFAULT_INLINE_ICONS_PAGE_BLACKLIST,
        InlineIconsPageWhitelist: DEFAULT_INLINE_ICONS_PAGE_WHITELIST,
        InlineIcons: DEFAULT_INLINE_ICONS,
        InlineIconsStylesheet: DEFAULT_INLINE_ICONS_STYLESHEET,
        InlineIconsMinWidth: DEFAULT_INLINE_ICONS_MIN_WIDTH,
        InlineIconsMinHeight: DEFAULT_INLINE_ICONS_MIN_HEIGHT,
        DisableInlineLinks_4chan: DEFAULT_DISABLE_INLINE_LINKS_4CHAN,
        DisableInlineLinks_8chan: DEFAULT_DISABLE_INLINE_LINKS_8CHAN,
        DisableInlineLinks_kohlchan: DEFAULT_DISABLE_INLINE_LINKS_KOHLCHAN,
        DisableInlineLinks_shamikooo: DEFAULT_DISABLE_INLINE_LINKS_SHAMIKOOO,
        ApiCredAutofill: DEFAULT_API_CRED_AUTOFILL,
        PrimaryAPI: DEFAULT_PRIMARY_API,
        InlineLookupPersistentToggle: true,
        InlineIconsPersistentToggle: true
    }, function(items) {
        networkTimeout = items.NetworkTimeout;
        if (items.InlineLinkLookup || items.InlineIcons) {
            limit = items.InlineLookupLimit;
            opacity = items.InlineLinkOpacity;
            allowOpacity = items.AllowOpacity;
            allowBorders = items.AllowBorders;
            sentURLFeedback = items.SentURLFeedback;
            redBorderColor = items.RedBorderColor;
            redBorderColorDupe = items.RedBorderColorDupe;
            greenBorderColor = items.GreenBorderColor;
            yellowBorderColor = items.YellowBorderColor;
            yellowBorderColorDupe = items.YellowBorderColorDupe;
            blueBorderColor = items.BlueBorderColor;
            silverBorderColor = items.SilverBorderColor;
            inlineLookupStrict = items.InlineLookupURLStrictMode;
            customCSSFound = items.InlineLookupCSSFound.trim();
            customCSSDeleted = items.InlineLookupCSSDeleted.trim();
            customCSSMixed = items.InlineLookupCSSMixed.trim();
            customCSSDeletedDupe = items.InlineLookupCSSDeletedDupe.trim();
            customCSSMixedDupe = items.InlineLookupCSSMixedDupe.trim();
            customCSSAnchor = items.InlineLookupCSSAnchor.trim();
            customCSSSubscribed = items.InlineLookupCSSSubscribed.trim();

            noLinks_4chan = items.DisableInlineLinks_4chan;
            noLinks_8chan = items.DisableInlineLinks_8chan;
            noLinks_kohlchan = items.DisableInlineLinks_kohlchan;
            noLinks_shamikooo = items.DisableInlineLinks_shamikooo;

            urlReplacements = processUrlReplacements(items.InlineLookupURLReplacements);

            blacklist = splitAndCleanRawRegexList(items.InlineLookupBlacklist);
            iconBlacklist = splitAndCleanRawRegexList(items.InlineIconsBlacklist);
            iconWhitelist = splitAndCleanRawRegexList(items.InlineIconsWhitelist);
            iconMinWidth = items.InlineIconsMinWidth;
            iconMinHeight = items.InlineIconsMinHeight;

            const iconStyle = document.createElement('style');
            iconStyle.innerHTML = items.InlineIconsStylesheet.trim();
            hcIconStylesheetText = iconStyle.innerHTML;
            document.head.appendChild(iconStyle);

            inlineLookupTempDisabled = !items.InlineLookupPersistentToggle;
            inlineIconsTempDisabled = !items.InlineIconsPersistentToggle;

            if (items.InlineLinkLookup && inline_lookup_blacklist_whitelist_check(window.location.href, items.InlineLookupPageBlacklist, items.InlineLookupPageWhitelist)) {
                if (!items.LimitedInlineLinkLookup || items.PrimaryAPI == "hydownloader") {
                    startInlineLookup();
                } else {
                    if (is_valid_url_for_lookup(window.location.href, false)) {
                        withCurrentClientCredentials(function(items) {
                            chrome.runtime.sendMessage({
                                    what: "urlInfoLookup",
                                    api: items.PrimaryAPI,
                                    url: window.location.href,
                                    apiurl: items.PrimaryURL,
                                    apikey: items.PrimaryKey,
                                    timeout: items.NetworkTimeout,
                                    no_replacements: false
                                },
                                function(resp) {
                                    if (resp['url_type'] != 5) startInlineLookup();
                                });
                        });
                    }
                }
            }
            if (items.InlineIcons && inline_lookup_blacklist_whitelist_check(window.location.href, items.InlineIconsPageBlacklist, items.InlineIconsPageWhitelist)) {
                if (!items.LimitedInlineIcons || items.PrimaryAPI == "hydownloader") {
                    startInlineIcons();
                } else {
                    if (is_valid_url_for_lookup(window.location.href, false)) {
                        withCurrentClientCredentials(function(items) {
                            chrome.runtime.sendMessage({
                                    what: "urlInfoLookup",
                                    api: items.PrimaryAPI,
                                    url: window.location.href,
                                    apiurl: items.PrimaryURL,
                                    apikey: items.PrimaryKey,
                                    timeout: items.NetworkTimeout,
                                    no_replacements: false
                                },
                                function(resp) {
                                    if (resp['url_type'] != 5) startInlineIcons();
                                });
                        });
                    }
                }
            }
        }
        customCSSHighlight = items.InlineLookupCSSHighlight.trim();

        if (items.InlineLinkContext) {
            getMultiItemConfig(function(MenuConfigRaw) {
                let menuConfig = JSON.parse(MenuConfigRaw);
                for (let i = 0; i < menuConfig.length; i++) {
                    if (isMenuDisabled(menuConfig[i])) continue;
                    if (getActualContexts(menuConfig[i]).includes('inline_link')) {
                        if (menuConfig[i].hasOwnProperty('inline_title')) {
                            set_up_inline_links(menuConfig[i]['id'], menuConfig[i]['inline_title']);
                        } else {
                            set_up_inline_links(menuConfig[i]['id'], menuConfig[i]['title']);
                        }
                    }
                    if (getActualContexts(menuConfig[i]).includes('inline_link_multiple')) {
                        if (menuConfig[i].hasOwnProperty('inline_title')) {
                            set_up_inline_links_multiple(menuConfig[i]['id'], menuConfig[i]['inline_title']);
                        } else {
                            set_up_inline_links_multiple(menuConfig[i]['id'], menuConfig[i]['title']);
                        }
                    }
                }
            });
        }

        getMultiItemConfig(config => {
            if (isPixivWorkDiscoveryQueue(window.location.href) && config) {
                startPixivWorkDiscoveryQueueBlacklisting(config);
            }
        }, 'PixivWorkDiscoveryQueueArtistBlacklist');

        if(items.ApiCredAutofill) {
            waitingForCredentialsFillIn = true;
            credentialsObserver.observe(document.body, {childList: true, subtree: true});
            setTimeout(fillInAPICredentials, 1500)
        } else fillInDisabled = true;
    });
});

function fillInAPICredentials() {
    if(fillInDisabled) return;
    waitingForCredentialsFillIn = false;
    let keyFields = document.getElementsByName("hydrusApiKey")
    let urlFields = document.getElementsByName("hydrusApiUrl")
    let emptyKeyFields = [];
    let emptyUrlFields = [];
    for(let i = 0; i < keyFields.length; ++i) {
        if(keyFields[i].value.toString().length == 0) emptyKeyFields.push(keyFields[i])
    }
    for(let i = 0; i < urlFields.length; ++i) {
        if(urlFields[i].value.toString().length == 0) emptyUrlFields.push(urlFields[i])
    }
    if(emptyKeyFields.length > 0 || emptyUrlFields.length > 0) {
        if(window.confirm("Hydrus Companion has detected some empty input fields for Hydrus API credentials on this page. Do you want to fill them in with your current Hydrus Companion credentials?")) {
            withCurrentClientCredentials(function(items) {
                for(let i = 0; i < emptyKeyFields.length; ++i) {
                    emptyKeyFields[i].value = items.APIKey;
                    fireInputEvent(emptyKeyFields[i])
                }
                for(let i = 0; i < emptyUrlFields.length; ++i) {
                    emptyUrlFields[i].value = items.APIURL;
                    fireInputEvent(emptyUrlFields[i])
                }
            });
        } else fillInDisabled = true;
    }
}

function fireInputEvent(element) {
    if ("createEvent" in document) {
        var evt = document.createEvent("HTMLEvents");
        evt.initEvent("input", false, true);
        element.dispatchEvent(evt);
    }
    else
        element.fireEvent("input");
}

let observer;

function do_philomena_search(url) {
    document.getElementById("scraper_url").value = url;
    document.getElementById("js-scraper-preview").click();

    const targetNode = document.getElementById('js-image-upload-previews')
    const config = { attributes: true, childList: true, subtree: true }

    const callback = (mutationsList, observer) => {
        for (const mutation of mutationsList) {
            if (mutation.type === 'childList') {
                observer.disconnect()
                document.querySelector('main > form > .field > input[type=submit]').click();
            }
        }
    }

    observer = new MutationObserver(callback)
    observer.observe(targetNode, config)
}

function do_kheina_search(url) {
    var injectedCode = 'setCookie("maxrating",2);sendApiCall("url", "'+url+'");';
    var script = document.createElement('script');
    script.textContent = injectedCode;
    (document.head||document.documentElement).appendChild(script);
    script.remove();
}

function urls_from_page_source(regex) {
  const urlRegex = /((([A-Za-z]{3,9}:(?:\/\/)?)(?:[\-;:&=\+\$,\w]+@)?[A-Za-z0-9\.\-]+|(?:www\.|[\-;:&=\+\$,\w]+@)[A-Za-z0-9\.\-]+)((?:\/[\+~%\/\.\w\-_]*)?\??(?:[\-\+=&;%@\.\w_]*)#?(?:[\.\!\/\\\w]*))?)/g;
  let htmlStr = new XMLSerializer().serializeToString(document);
  //fixup html string
  //fucking retard 4chan inserts <wbr> tags into the middle of the text
  htmlStr = htmlStr.replaceAll(/<wbr\s*\/?\s*>/g, "");
  htmlStr = htmlStr.replaceAll(/litter\s+catbox/g,"litter.catbox")
  htmlStr = htmlStr.replaceAll(/files\s+catbox/g,"files.catbox")
  htmlStr = htmlStr.replaceAll(/catbox.moe\/\s+c\//g,"catbox.moe/c/")
  htmlStr = htmlStr.replaceAll(/catbox\s+moe/g,"catbox.moe")
  let userRegex = new RegExp(regex);
  let htmlUrls = [];
  document.querySelectorAll("img").forEach(function(e) {htmlUrls.push(e.src); });
  document.querySelectorAll("a").forEach(function(e) {htmlUrls.push(e.href); });
  let urls = [];
  for(urlIterable of [htmlUrls, htmlStr.matchAll(urlRegex)])
  {
    for(url of urlIterable) {
      let fullUrl = url;
      if(typeof url !== 'string') fullUrl = url[0];
      if(userRegex.test(fullUrl)) {
        urls.push(fullUrl);
      }
    }
  }
  let uniqueUrls = [...new Set(urls)];
  return Array.from(uniqueUrls);
}
