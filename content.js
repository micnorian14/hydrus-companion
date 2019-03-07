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
        sendResponse({result: true});
    } else if (request.what == "confirm") {
        sendResponse({result: confirm(request.text)});
    } else if (request.what == "prompt") {
        sendResponse({result: prompt(request.text, request.defaultText)});
    }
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