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

// Desktop notifications and in-page alert/prompt/confirm dialogs (shown by the content script).
// Part of the MV3 service worker (native ES module, no build step).

import {
    DEFAULT_COMPACT_NOTIFICATIONS,
    DEFAULT_RANDOMIZE_NOTIFICATION_TITLES,
    get_random_id,
    hc_storage_get,
} from './common.js';

export function customAlert(text) {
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
}

export function customPrompt(text, defaultText, callback) {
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
            if (!response) return; // no content script on this page
            callback(response.result);
        })
    });
}

export function customConfirm(text, callback) {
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
            if (!response) return; // no content script on this page
            callback(response.result);
        })
    });
}

export function notify_internal(a, id, title, text, prefix, error) {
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

export function notify_error(a, id, title, text, prefix = '') {
    notify_internal(a, id, title, text, prefix, true);
}

export function notify_succ(a, id, title, text, prefix = '') {
    notify_internal(a, id, title, text, prefix, false);
}
