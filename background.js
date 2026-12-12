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

// MV3 service worker entry point ("type": "module" in manifest.json).
//
// This file only wires things up. Every chrome.* event listener is registered
// synchronously at the top level, so it is active whenever Chromium wakes the
// service worker for that event. The actual logic lives in bg/:
//
//   bg/common.js          ES module view of the shared common.js
//   bg/notify.js          notifications and in-page alert/prompt/confirm
//   bg/util.js            shared helpers and URL template substitution
//   bg/offscreen.js       offscreen document (DOM parsing, clipboard)
//   bg/hydrus-api.js      Hydrus / hydownloader API helpers
//   bg/cookies.js         cookie export, sending and automatic sync
//   bg/hydrus-actions.js  sending URLs/tabs/tags to Hydrus and hydownloader
//   bg/sources.js         collecting URLs from selections, pages and tabs
//   bg/reverse-search.js  IQDB / SauceNAO / simple reverse image lookups
//   bg/tab-status.js      toolbar badge and title for the active tab
//   bg/menus.js           action dispatcher, context menus and shortcuts
//   bg/messages.js        runtime message handler

import { recreate_menus } from './bg/common.js';
import { onClickHandler, onCommand } from './bg/menus.js';
import { onTabActivated, onTabCreated, onTabUpdated, onTabRemoved } from './bg/tab-status.js';
import { onRuntimeMessage } from './bg/messages.js';
import { onPendingSearchTabUpdated, onPendingSearchTabRemoved } from './bg/reverse-search.js';
import { check_autosend_cookies, ensureCookieAlarm, onCookieAlarm } from './bg/cookies.js';

chrome.contextMenus.onClicked.addListener(onClickHandler);

// Toolbar badge / title for the active tab
chrome.tabs.onActivated.addListener(onTabActivated);
chrome.tabs.onCreated.addListener(onTabCreated);
chrome.tabs.onUpdated.addListener(onTabUpdated);
chrome.tabs.onRemoved.addListener(onTabRemoved);

chrome.commands.onCommand.addListener(onCommand);

chrome.runtime.onMessage.addListener(onRuntimeMessage);

// Context menus are rebuilt on install/update and browser start (and on request
// from the options page), not on every service worker wake-up.
chrome.runtime.onInstalled.addListener(function() {
    recreate_menus();
});

chrome.runtime.onStartup.addListener(function() {
    recreate_menus();
});

// Twibooru / kheina reverse searches: submit the search form once the tab loads,
// and forget pending searches for tabs closed before that.
chrome.tabs.onUpdated.addListener(onPendingSearchTabUpdated);
chrome.tabs.onRemoved.addListener(onPendingSearchTabRemoved);

// Automatic cookie sync: a 5 minute alarm, plus a check whenever the worker starts.
ensureCookieAlarm();
chrome.alarms.onAlarm.addListener(onCookieAlarm);
check_autosend_cookies();
