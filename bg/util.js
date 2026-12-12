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

// Small shared helpers: array utilities, %TEMPLATE% substitution for rewrite_url/tags_from_url rules, delayed tab opening.
// Part of the MV3 service worker (native ES module, no build step).

import { replaceAll } from './common.js';

export function remove_arr_dupes(a) {
    var temp = {};
    for (var i = 0; i < a.length; i++) temp[a[i]] = true;
    return Object.keys(temp);
}

export function get_template_occurrences(pattern, string) {
    const re = new RegExp("!"+pattern+"\\{([0-9]+)\\}", "g");
    let m;
    let res = [];

    do {
        m = re.exec(string);
        if (m) res.push(Number(m[1]));
    } while (m);
    return res;
}

export function try_sub_template(pattern, tab_url_title) {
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
        match = RegExp(pattern[1]).exec(tab_url_title.tabUrl);
        if (match != null) {
            const nums = get_template_occurrences("tabUrl", result);
            for (i = 0; i < nums.length; i++) {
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
        match = RegExp(pattern[2]).exec(tab_url_title.tabTitle);
        if (match != null) {
            const nums = get_template_occurrences("tabTitle", result);
            for (i = 0; i < nums.length; i++) {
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

export function repeat_item(item, n) {
    var res = [];
    for (var i = 0; i < n; i++) res.push(item);
    return res;
}

export function open_links_with_delay(urls, delay) {
    for (var j = 0; j < urls.length; j++) {
        if (delay > 0 && j > 0) {
            function outer(k, url) {
                setTimeout(function() {
                    chrome.tabs.create({
                        url: url,
                        active: false
                    });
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
