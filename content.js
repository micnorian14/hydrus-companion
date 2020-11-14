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

let waitingForCredentialsFillIn = false;
let fillInDisabled = false;
let blacklist = [];
let urlReplacements = [];
let customCSSFound = '';
let customCSSDeleted = '';
let customCSSMixed = '';
let customCSSHighlight = '';
let currentHoveredLink = '';
let currentHoveredImage = '';
let sentURLFeedback = false;
let currReqs = 0;
let limit = 50;
let allowOpacity = false;
let allowBorders = false;
let inlineLookupStrict = false;
let redBorderColor;
let greenBorderColor;
let yellowBorderColor;
let opacity;
let networkTimeout;
let inlineLookupTempDisabled = false;
let pixivWorkDiscoveryQueueArtistIds,
    pixivWorkDiscoveryQueueRootNodeObserver,
    pixivWorkDiscoveryQueueWorkNodeObserver
let noLinks_4chan = false;
let noLinks_kohlchan = false;
let noLinks_8chan = false;
let noLinks_discord = false;
let noLinks_shamikooo = false;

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
    } //fuck you, firefox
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
    } else if (request.what == "confirm") {
        sendResponse({
            result: window.confirm(request.text)
        });
    } else if (request.what == "prompt") {
        sendResponse({
            result: window.prompt(request.text, request.defaultText)
        });
    } else if (request.what == "toggleInlineLookup") {
        inlineLookupTempDisabled = !inlineLookupTempDisabled;
        tempToggleInlineLookup();
    } else if (request.what == "refreshInlineLookup") {
        $("[data-hydrus-orig-style]").each(function() {
            $(this).attr('style', attrOrEmpty('data-hydrus-orig-style', $(this)));
        });
        $("[data-hydrus]").removeAttr("data-hydrus");
        $("[data-hydrus-inline-lookup-style]").removeAttr("data-hydrus-inline-lookup-style");
    } else if (request.what == "getTagPageData") { //The proper place of this code would be in the background script but retarded mozilla devs won't support calling prompt/confirm from there
        var a = request.action;
        var res = {};
        var service_names_to_tags = {};
        if (a.hasOwnProperty('tags')) service_names_to_tags = a.tags;
        if (a.hasOwnProperty('ask_tags')) {
            for (var i = 0; i < a['ask_tags'].length; i++) {
                var services = a['ask_tags'][i].join(", ");
                var msg = `Tags separated by '${request.TagInputSeparator}' for service${a['ask_tags'][i].length < 2 ? "" : "s"} ${services}:`;
                var res_ = window.prompt(msg, "");
                if (res_ !== null && res_ !== undefined) {
                    var tags = res_.split(request.TagInputSeparator);
                    for (var j = 0; j < a['ask_tags'][i].length; j++) {
                        if (!service_names_to_tags.hasOwnProperty(a['ask_tags'][i][j])) service_names_to_tags[a['ask_tags'][i][j]] = [];
                        for (var k = 0; k < tags.length; k++) {
                            service_names_to_tags[a['ask_tags'][i][j]].push(tags[k].trim());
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
            //console.log('currentHoveredLink:'+currentHoveredLink);
            break;
        }
    }
    if (hoveredEl == null || !('tagName' in hoveredEl) || hoveredEl.tagName !== 'A') {} else {
        currentHoveredLink = hoveredEl.href;
        //console.log('currentHoveredLink:'+currentHoveredLink);
    }

    hoveredEl = event.target;
    parentStepCount = 0;
    while (!(hoveredEl.tagName == 'IMG' || hoveredEl.tagName == 'VIDEO') && parentStepCount < 50) {
        if (hoveredEl != null) hoveredEl = hoveredEl.parentElement;
        parentStepCount++;
        if (hoveredEl == null || !('tagName' in hoveredEl) || hoveredEl.tagName == 'BODY') {
            currentHoveredImage = '';
            //console.log('currentImage:'+currentHoveredImage);
            break;
        }
    }

    if (hoveredEl == null || !('tagName' in hoveredEl) || !(hoveredEl.tagName == 'IMG' || hoveredEl.tagName == 'VIDEO')) {} else {
        currentHoveredImage = hoveredEl.src;
        //console.log('currentImage:'+currentHoveredImage);
    }
});

function attrOrEmpty(attr, element) {
    let val = element.attr(attr);
    if(!val) return "";
    return val;
}

function appendToStyle(element, css, transient = false) {
    if(!element.is('[data-hydrus-orig-style]')) element.attr('data-hydrus-orig-style', attrOrEmpty('style', element));
    if(!(element.is('[data-hydrus-inline-lookup-style]') && String(element.attr('data-hydrus-inline-lookup-style')).indexOf(css) != -1)) {
        element.attr('style', attrOrEmpty('style', element)+';'+css);
        if(!transient) element.attr('data-hydrus-inline-lookup-style', attrOrEmpty('data-hydrus-inline-lookup-style',element)+';'+css);
    }
}

function tempToggleInlineLookup()
{
    if(inlineLookupTempDisabled) {
        $("[data-hydrus-orig-style]").each(function() {
            $(this).attr('style', attrOrEmpty('data-hydrus-orig-style', $(this)));
        });
    }
    else {
        $("[data-hydrus-inline-lookup-style]").each(function() {
            $(this).attr('style', $(this).attr('style')+';'+$(this).attr('data-hydrus-inline-lookup-style'));
        });
    }
}

function hydrus_url_lookup(apiurl, apikey, url, element, norepl = false) {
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
        for(var i = 0; i < urlReplacements.length; i+=2) {
            if(i+1 >= urlReplacements.length) break;
            let from_ = urlReplacements[i];
            let to_ = urlReplacements[i+1];
            let replaced = url.replace(new RegExp(from_), to_);
            if(url != replaced) {
                currReqs++;
                hydrus_url_lookup(apiurl, apikey, replaced, element, true);
            }
        }
    }

    chrome.runtime.sendMessage({
            what: "fileStatusLookup",
            url: url,
            apiurl: apiurl,
            apikey: apikey,
            timeout: networkTimeout
        },
        function(response) {
            var inDB = false;
            var deleted = false;
            for (var i = 0; i < response.length; i++) {
                if (response[i]["status"] == 2) inDB = true;
                if (response[i]["status"] == 3) deleted = true;
            }
            let noCustomStyling = false;
            if (inDB && !deleted) {
                if (customCSSFound.length > 0) {
                    appendToStyle(element, customCSSFound);
                } else {
                    noCustomStyling = true;
                    appendToStyle(element, `border-color:${greenBorderColor} !important`);
                }
            } else if(!inDB && deleted) {
                if (customCSSDeleted.length > 0) {
                    appendToStyle(element, customCSSDeleted);
                } else {
                    noCustomStyling = true;
                    appendToStyle(element, `border-color:${redBorderColor} !important`);
                }
            } else if(inDB && deleted) {
                if (customCSSMixed.length > 0) {
                    appendToStyle(element, customCSSMixed);
                } else {
                    noCustomStyling = true;
                    appendToStyle(element, `border-color:${yellowBorderColor} !important`);
                }
            }
            if (noCustomStyling) {
                if (allowOpacity) appendToStyle(element, `opacity:${opacity} !important`);
                if (allowBorders) {
                    appendToStyle(element, `border-style:dashed !important;border-width:3px !important`);
                }
            }
        });
    element.attr('data-hydrus', 'DONE');
    currReqs--;
}

function get_div_bkg_image(div) {
    var bg_url = div.css('background-image');
    // ^ Either "none" or url("...urlhere..")
    bg_url = /^url\((['"]?)(.*)\1\)$/.exec(bg_url);
    bg_url = bg_url ? bg_url[2] : ""; // If matched, retrieve url, otherwise ""
    return bg_url;
}

var lookupQueue = [];

function queue_for_lookup(url, element) {
    lookupQueue.push([url, element]);
}

function process_lookup_queue(url, element) {
    if(inlineLookupTempDisabled) return;
    if (lookupQueue.length > 0 && currReqs < limit) {
        withCurrentClientCredentials(function(items) {
            while (lookupQueue.length > 0 && currReqs < limit) {
                var currItem = lookupQueue.shift();
                currReqs++;
                hydrus_url_lookup(items.APIURL, items.APIKey, currItem[0], currItem[1]);
            }
        });
    }
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError);
    }
}

function highlight_if_match(element_url, element, target_url) {
    if(target_url == element_url) {
        if(customCSSHighlight.length > 0) {
            appendToStyle(element, customCSSHighlight);
        } else {
        appendToStyle(element, `border-style:dashed !important;border-width:3px !important`);
        element.css('border-color', '');
        appendToStyle(element, `border-color: orange !important`, true);
        setTimeout(() => {
            element.css('border-color', '');
            appendToStyle(element, `border-color: black !important`, true);
            setTimeout(() => {
                element.css('border-color', '');
                appendToStyle(element, `border-color: orange !important`, true);
                setTimeout(() => {
                    element.css('border-color', '');
                    appendToStyle(element, `border-color: black !important`, true);
                    setTimeout(() => {
                        element.css('border-color', '');
                        appendToStyle(element, `border-color: orange !important`, true);
                        setTimeout(() => {
                            element.css('border-color', '');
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
    var pixiv = window.location.href.indexOf('pixiv.net') != -1;
    if(!pixiv) {
        $("img").each(function() {
                if ($(this).parent().prop("tagName") != "A") {
                    highlight_if_match($(this).prop('src'), $(this), url);
            }
        });
    }
    $("a").each(function() {
            var children_found = false;
            var href = this.href;
            $(this).children().each(function() {
                    if ($(this).prop("tagName") == "IMG") {
                        children_found = true;
                        highlight_if_match($(this).prop('src'), $(this), url);
                        highlight_if_match(href, $(this), url);
                    } else if ($(this).prop("tagName") == "DIV") {
                        if (pixiv) {
                            if (!$(this).is(':first-child') && !$(this).hasClass('page-count')) {
                                children_found = true;
                                highlight_if_match(href, $(this), url);
                            }
                        }
                        var bkgname = get_div_bkg_image($(this));
                        if (bkgname != "") {
                            children_found = true;
                            highlight_if_match(bkgname, $(this), url);
                            highlight_if_match(href, $(this), url);
                        }
                    }
            });
            if (!children_found) {
                highlight_if_match(href, $(this), url);
            }
    });
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError);
    }
}

function do_inline_link_lookups() {
    if(inlineLookupTempDisabled) return;
    var pixiv = window.location.href.indexOf('pixiv.net') != -1;
    if(!pixiv) {
        $("img").each(function() {
            if ($(this).attr('data-hydrus') != 'DONE') {
                if ($(this).parent().prop("tagName") != "A") {
                    queue_for_lookup($(this).prop('src'), $(this));
                    $(this).attr('data-hydrus', 'DONE');
                }
            }
        });
    }
    $("a").each(function() {
        if ($(this).attr('data-hydrus') != 'DONE') {
            var children_found = false;
            var href = this.href;
            $(this).children().each(function() {
                if ($(this).attr('data-hydrus') != 'DONE') {
                    if ($(this).prop("tagName") == "IMG") {
                        children_found = true;
                        queue_for_lookup($(this).prop('src'), $(this));
                        queue_for_lookup(href, $(this));
                        $(this).attr('data-hydrus', 'DONE');
                    } else if ($(this).prop("tagName") == "DIV") {
                        if (pixiv) {
                            if ($(this).attr('data-hydrus') != 'DONE' && !$(this).is(':first-child') && !$(this).hasClass('page-count')) {
                                children_found = true;
                                queue_for_lookup(href, $(this));
                                $(this).attr('data-hydrus', 'DONE');
                            }
                        }
                        var bkgname = get_div_bkg_image($(this));
                        if (bkgname != "") {
                            children_found = true;
                            queue_for_lookup(bkgname, $(this));
                            queue_for_lookup(href, $(this));
                            $(this).attr('data-hydrus', 'DONE');
                        }
                    }
                } else children_found = true;
            });
            if (!children_found) {
                queue_for_lookup(href, $(this));
                $(this).attr('data-hydrus', 'DONE');
            }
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
    $("article.glass.media > figcaption").each(function() {
        var u = $(this).children("a").last().prop('href');
        $(this).append(" ");
        $('<a href="#">[' + title + ']</a>').appendTo(this).click(function() {
            inline_link_download(id, u, []);
            return false;
        });
    });
}

function set_up_inline_links_4chan(id, title) {
    $(".file-info").each(function() {
        var u = $(this).children("a").first().attr('href');
        $(this).append(" ");
        $('<a href="#">[' + title + ']</a>').appendTo(this).click(function() {
            var tags = [];
            if ($(".subject").first().text().length > 0) tags.push('thread:' + $(".subject").first().text());
            inline_link_download(id, u, tags);
            return false;
        });
    });
    if ($(".file-info").length == 0) {
        $(".file").each(function() {
            var u = $(this).children("a").first().attr('href');
            if (u.startsWith("//")) u = "https:" + u;
            $(this).append(" ");
            $('<a href="#">[' + title + ']</a>').appendTo(this).click(function() {
                var tags = [];
                if ($(".subject").first().text().length > 0) tags.push('thread:' + $(".subject").first().text());
                inline_link_download(id, u, tags);
                return false;
            });
        });
    }
}

function set_up_inline_links_multiple_4chan(id, title) {
    $(".navLinks").each(function() {
        $(this).append(" ");
        $('<a href="#">[' + title + ']</a>').appendTo(this).click(function() {
            var tags = [];
            if ($(".subject").first().text().length > 0) tags.push('thread:' + $(".subject").first().text());
            var urls = [];
            $(".file-info").each(function() {
                urls.push($(this).children("a").first().attr('href'));
            });
            if (urls.length == 0) {
                $(".file").each(function() {
                    var u = $(this).children("a").first().attr('href');
                    if (u.startsWith("//")) u = "https:" + u;
                    urls.push(u);
                });
            }
            inline_link_download_multiple(id, urls, tags);
            return false;
        });
    });
}

function set_up_inline_links_4plebs_desuarchive(id, title) {
    $(".thread_image_box").each(function() {
        var u = $(this).children("a").first().attr('href');
        $(this).append("<br>");
        $('<a href="#">[' + title + ']</a>').appendTo(this).click(function() {
            var tags = [];
            if ($("h2.post_title").first().text().length > 0) tags.push('thread:' + $("h2.post_title").first().text());
            inline_link_download(id, u, tags);
            return false;
        }).css("font-size", "13px");
    });
}

function set_up_inline_links_4plebs_desuarchive_multiple(id, title) {
    $(".nav.pull-right").each(function() {
        $(this).append(" ");
        $('<div><a href="#">[' + title + ']</a></div>').appendTo(this).click(function() {
            var tags = [];
            if ($("h2.post_title").first().text().length > 0) tags.push('thread:' + $("h2.post_title").first().text());
            var urls = [];
            $(".thread_image_box").each(function() {
                urls.push($(this).children("a").first().attr('href'));
            });
            inline_link_download_multiple(id, urls, tags);
            return false;
        }).css('text-align', 'center').children("a").css('color', 'white');
    });
}

function set_up_inline_links_8kun(id, title) {
    $(".fileinfo").each(function() {
        var u = $(this).children("a").first().attr('href');
        $('<a href="#">[' + title + ']</a>').click(function() {
            inline_link_download(id, u, []);
            return false;
        }).insertBefore($(this).children(".unimportant").first());
        $("<span> </span>").insertBefore($(this).children(".unimportant").first());
    });
}

function set_up_inline_links_kohl(id, title) {
    $(".uploadDetails").each(function() {
        var u = $(this).children("a").first().attr('href');
        if (!u.startsWith("http")) u = "https://kohlchan.net/" + u;
        $('<a href="#">[' + title + ']</a>').click(function() {
            inline_link_download(id, u, []);
            return false;
        }).insertBefore($(this).children(".nameLink").first());
        if ($(this).attr('data-hydrus-kohl') != 'DONE') {
            $('<br>').insertBefore($(this).children(".hideFileButton").first());
            $(this).attr('data-hydrus-kohl', 'DONE');
        }
    });
}

function set_up_inline_links_discord(ids, titles) {
    $(".container-1ov-mD").each(function() {
        if ($(this).attr('data-hydrus-discord') == 'DONE') return;
        let rawUrls = [];
        $(this).find("video:not(.emoji):not(.embedVideoImageComponentInner-2Ujh_1)").each(function(){
            if($(this).closest(".embedFull-2tM8--").length == 0) rawUrls.push($(this).attr('src'))
        });
        $(this).find("img:not(.emoji):not(.embedVideoImageComponentInner-2Ujh_1)").each(function(){
            if($(this).closest(".embedFull-2tM8--").length == 0) rawUrls.push($(this).attr('src'))
        });
        if(rawUrls.length == 0) return;
        $(this).attr('data-hydrus-discord', 'DONE');
        for(urlRaw of rawUrls) {
            let url = urlRaw.split('?')[0];
            let div = $("<div></div>");
            for(let i = 0; i < ids.length; ++i) {
                $('<a style="font-size:11pt;margin-right:2px" href="#">[' + titles[i] + ']</a>').click(function() {
                    inline_link_download(ids[i], url, []);
                    return false;
                }).appendTo(div);
            }
            div.appendTo($(this))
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
    } else if (u.indexOf("8kun.top") != -1) {
        //TODO
    } else if (u.indexOf("kohlchan.net") != -1) {
        //TODO
    } else if (u.indexOf("4plebs.org") != -1 || u.indexOf("desuarchive.org") != -1) {
        if(!noLinks_4chan) set_up_inline_links_4plebs_desuarchive_multiple(id, title);
    }
}

function startInlineLookup() {
    do_inline_link_lookups();
    setInterval(function() {
        if (typeof chrome.app == 'undefined' || typeof chrome.app.isInstalled !== 'undefined') do_inline_link_lookups();
    }, 1250);
}

function startDiscordIntegrations(ids, titles) {
    set_up_inline_links_discord(ids, titles);
    setInterval(function() {
        set_up_inline_links_discord(ids, titles);
    }, 1250);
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

$(document).ready(function() {
    chrome.storage.sync.get({
        InlineLookupLimit: DEFAULT_INLINE_LOOKUP_LIMIT,
        InlineLinkLookup: DEFAULT_INLINE_LINK_LOOKUP,
        InlineLinkContext: DEFAULT_INLINE_LINK_CONTEXT,
        InlineLinkOpacity: DEFAULT_INLINE_LINK_OPACITY,
        SentURLFeedback: DEFAULT_SENT_URL_FEEDBACK,
        AllowOpacity: DEFAULT_ALLOW_OPACITY,
        AllowBorders: DEFAULT_ALLOW_BORDERS,
        RedBorderColor: DEFAULT_RED_BORDER_COLOR,
        GreenBorderColor: DEFAULT_GREEN_BORDER_COLOR,
        YellowBorderColor: DEFAULT_YELLOW_BORDER_COLOR,
        LimitedInlineLinkLookup: DEFAULT_LIMITED_INLINE_LINK_LOOKUP,
        InlineLookupURLStrictMode: DEFAULT_INLINE_LOOKUP_URL_STRICT_MODE,
        InlineLookupCSSFound: DEFAULT_INLINE_LOOKUP_CSS_FOUND,
        InlineLookupCSSHighlight: DEFAULT_INLINE_LOOKUP_CSS_HIGHLIGHT,
        InlineLookupCSSMixed: DEFAULT_INLINE_LOOKUP_CSS_MIXED,
        InlineLookupCSSDeleted: DEFAULT_INLINE_LOOKUP_CSS_DELETED,
        NetworkTimeout: DEFAULT_NETWORK_TIMEOUT,
        InlineLookupURLReplacements: DEFAULT_INLINE_LOOKUP_URL_REPLACEMENTS,
        InlineLookupBlacklist: DEFAULT_INLINE_LOOKUP_BLACKLIST,
        InlineLookupPageBlacklist: DEFAULT_INLINE_LOOKUP_PAGE_BLACKLIST,
        InlineLookupPageWhitelist: DEFAULT_INLINE_LOOKUP_PAGE_WHITELIST,
        DisableInlineLinks_4chan: DEFAULT_DISABLE_INLINE_LINKS_4CHAN,
        DisableInlineLinks_8chan: DEFAULT_DISABLE_INLINE_LINKS_8CHAN,
        DisableInlineLinks_kohlchan: DEFAULT_DISABLE_INLINE_LINKS_KOHLCHAN,
        DisableInlineLinks_shamikooo: DEFAULT_DISABLE_INLINE_LINKS_SHAMIKOOO,
        DisableInlineLinks_discord: DEFAULT_DISABLE_INLINE_LINKS_DISCORD,
        ApiCredAutofill: DEFAULT_API_CRED_AUTOFILL
    }, function(items) {
        networkTimeout = items.NetworkTimeout;
        if (items.InlineLinkLookup) {
            limit = items.InlineLookupLimit;
            opacity = items.InlineLinkOpacity;
            allowOpacity = items.AllowOpacity;
            allowBorders = items.AllowBorders;
            sentURLFeedback = items.SentURLFeedback;
            redBorderColor = items.RedBorderColor;
            greenBorderColor = items.GreenBorderColor;
            yellowBorderColor = items.YellowBorderColor;
            inlineLookupStrict = items.InlineLookupURLStrictMode;
            customCSSFound = items.InlineLookupCSSFound.trim();
            customCSSDeleted = items.InlineLookupCSSDeleted.trim();
            customCSSMixed = items.InlineLookupCSSMixed.trim();

            noLinks_4chan = items.DisableInlineLinks_4chan;
            noLinks_8chan = items.DisableInlineLinks_8chan;
            noLinks_discord = items.DisableInlineLinks_discord;
            noLinks_kohlchan = items.DisableInlineLinks_kohlchan;
            noLinks_shamikooo = items.DisableInlineLinks_shamikooo;

            urlReplacements = items.InlineLookupURLReplacements.split("\n");
            let finalURLReplacements = []
            for(var i = 0; i < urlReplacements.length; i++) {
                let trimmed = urlReplacements[i].trim();
                if(trimmed.length > 0) finalURLReplacements.push(trimmed);
            }
            urlReplacements = finalURLReplacements;

            blacklist = splitAndCleanRawRegexList(items.InlineLookupBlacklist)

            if (inline_lookup_blacklist_whitelist_check(window.location.href, items.InlineLookupPageBlacklist, items.InlineLookupPageWhitelist)) {
                if (!items.LimitedInlineLinkLookup) {
                    startInlineLookup();
                } else {
                    if (is_valid_url_for_lookup(window.location.href, false)) {
                        withCurrentClientCredentials(function(items) {
                            chrome.runtime.sendMessage({
                                    what: "urlInfoLookup",
                                    url: window.location.href,
                                    apiurl: items.APIURL,
                                    apikey: items.APIKey,
                                    timeout: items.NetworkTimeout
                                },
                                function(resp) {
                                    if (resp['url_type'] != 5) startInlineLookup();
                                });
                        });
                    }
                }
                    setInterval(function() {
                if (typeof chrome.app == 'undefined' || typeof chrome.app.isInstalled !== 'undefined') process_lookup_queue();
                }, 100);
        }
        }
        customCSSHighlight = items.InlineLookupCSSHighlight.trim();

        if (items.InlineLinkContext) {
            getMultiItemConfig(function(MenuConfigRaw) {
                var menuConfig = JSON.parse(MenuConfigRaw);
                var allIDs = [];
                var allTitles = [];
                for (var i = 0; i < menuConfig.length; i++) {
                    if (isMenuDisabled(menuConfig[i])) continue;
                    if (getActualContexts(menuConfig[i]).includes('inline_link')) {
                        if (menuConfig[i].hasOwnProperty('inline_title')) {
                            set_up_inline_links(menuConfig[i]['id'], menuConfig[i]['inline_title']);
                            allTitles.push(menuConfig[i]['inline_title'])
                        } else {
                            set_up_inline_links(menuConfig[i]['id'], menuConfig[i]['title']);
                            allTitles.push(menuConfig[i]['title'])
                        }
                        allIDs.push(menuConfig[i]['id'])
                    }
                    if (getActualContexts(menuConfig[i]).includes('inline_link_multiple')) {
                        if (menuConfig[i].hasOwnProperty('inline_title')) {
                            set_up_inline_links_multiple(menuConfig[i]['id'], menuConfig[i]['inline_title']);
                        } else {
                            set_up_inline_links_multiple(menuConfig[i]['id'], menuConfig[i]['title']);
                        }
                    }
                }
                let u = window.location.href;
                if (u.indexOf("discord.com") != -1) {
                    if(!noLinks_discord) startDiscordIntegrations(allIDs, allTitles)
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
    $("#scraper_url").val(url);
    $("#js-scraper-preview").click();

    const targetNode = document.getElementById('js-image-upload-previews')
    const config = { attributes: true, childList: true, subtree: true }

    const callback = (mutationsList, observer) => {
        for (const mutation of mutationsList) {
            if (mutation.type === 'childList') {
                observer.disconnect()
                $('main > form > .field > input[type=submit]').click();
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
