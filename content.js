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

var currentHoveredLink = '';
var currentHoveredImage = '';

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

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (request.what == "getSelection") {
        if (chrome.runtime.lastError) {
            console.error(chrome.runtime.lastError);
        } //fuck you, firefox
        var selection = getSelectionHTML();
        sendResponse({
            body: selection,
            url: window.location.href,
            subject: document.title
        });
    } else if (request.what == "getHoveredLink") {
        if (chrome.runtime.lastError) {
            console.error(chrome.runtime.lastError);
        } //fuck you, firefox
        sendResponse({
            hoveredLink: currentHoveredLink
        });
    } else if (request.what == "getHoveredImage") {
        if (chrome.runtime.lastError) {
            console.error(chrome.runtime.lastError);
        } //fuck you, firefox
        sendResponse({
            hoveredImage: currentHoveredImage
        });
    } else if (request.what == "alert") {
        alert(request.text);
        sendResponse({
            result: true
        });
    } else if (request.what == "confirm") {
        sendResponse({
            result: confirm(request.text)
        });
    } else if (request.what == "prompt") {
        sendResponse({
            result: prompt(request.text, request.defaultText)
        });
    } else {
        sendResponse({});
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
    while (hoveredEl.tagName !== 'IMG' && parentStepCount < 50) {
        if (hoveredEl != null) hoveredEl = hoveredEl.parentElement;
        parentStepCount++;
        if (hoveredEl == null || !('tagName' in hoveredEl) || hoveredEl.tagName == 'BODY') {
            currentHoveredImage = '';
            break;
        }
    }

    if (hoveredEl == null || !('tagName' in hoveredEl) || hoveredEl.tagName !== 'IMG') {} else {
        currentHoveredImage = hoveredEl.src;
    }
});

function hydrus_url_lookup(apiurl, apikey, url, element) {
    if (url.startsWith('javascript:') || element.attr('data-hydrus') == 'DONE') return;
    var url_xhr = new XMLHttpRequest();
    url_xhr.open("GET", apiurl + '/add_urls/get_url_files' + format_params({
        url: url
    }), true);
    url_xhr.setRequestHeader("Hydrus-Client-API-Access-Key", apikey);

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
                if (inDB || deleted) {
                    element.css('border-style', 'dashed');
                    element.css('border-width', '3px');
                }
                if (inDB && deleted) {
                    element.css('border-color', "yellow" /*"#fdfd96"*/ );
                } else if (inDB) {
                    element.css('border-color', "green" /*"#77dd77"*/ );
                } else if (deleted) {
                    element.css('border-color', "red" /*"#ff6961"*/ );
                }
            }
            element.attr('data-hydrus', 'DONE');
        }
    }
    url_xhr.send();
}

function get_div_bkg_image(div) {
    var bg_url = div.css('background-image');
    // ^ Either "none" or url("...urlhere..")
    bg_url = /^url\((['"]?)(.*)\1\)$/.exec(bg_url);
    bg_url = bg_url ? bg_url[2] : ""; // If matched, retrieve url, otherwise ""
    return bg_url;
}

function do_inline_link_lookups() {
    chrome.storage.sync.get({
        InlineLinkLookup: DEFAULT_INLINE_LINK_LOOKUP
    }, function(opts) {
        withCurrentClientCredentials(function(items) {
            if (opts.InlineLinkLookup) {
                $("img").each(function() {
                    if ($(this).attr('data-hydrus') != 'DONE') {
                        if ($(this).parent().prop("tagName") != "A") {
                            hydrus_url_lookup(items.APIURL, items.APIKey, $(this).prop('src'), $(this));
                        }
                    }
                });
                $("a").each(function() {
                    if ($(this).attr('data-hydrus') != 'DONE') {
                        var children_found = false;
                        var href = this.href;
                        $(this).children().each(function() {
                            if ($(this).attr('data-hydrus') != 'DONE') {
                                if ($(this).prop("tagName") == "IMG") {
                                    children_found = true;
                                    hydrus_url_lookup(items.APIURL, items.APIKey, $(this).prop('src'), $(this));
                                    hydrus_url_lookup(items.APIURL, items.APIKey, href, $(this));
                                } else if ($(this).prop("tagName") == "DIV") {
                                    var bkgname = get_div_bkg_image($(this));
                                    if (bkgname != "") {
                                        children_found = true;
                                        hydrus_url_lookup(items.APIURL, items.APIKey, bkgname, $(this));
                                        hydrus_url_lookup(items.APIURL, items.APIKey, href, $(this));
                                    }
                                }
                            } else children_found = true;
                        });
                        if (!children_found) {
                            hydrus_url_lookup(items.APIURL, items.APIKey, href, $(this));
                        }
                    }
                });

            }
        })
    });
}

$(document).ready(function() {
    do_inline_link_lookups();
    setInterval(function() {
        do_inline_link_lookups();
    }, 1250);
});