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
/**
 * Listens for a request from the button in the browser.
 * When it sees the getSelection request, it returns the selection HTML, as well as the URL and title of the tab.
 */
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
    } else {
        sendResponse({});
    }
});

document.addEventListener('auxclick', function(event) {#
    TODO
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