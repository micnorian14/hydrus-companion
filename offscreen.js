function copyToClipboard(str) {
    const el = document.createElement('textarea');
    el.value = str;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
};

function containsSelector(element, selector, text) {
    var elements = element.querySelectorAll(selector);
    return Array.from(elements).filter(function(element) {
        return RegExp(text).test(element.textContent);
    });
};

function saucenaoUrlFilter(responseText, SauceNaoSimilarity, extprefix) {
    let container = document.createElement('div');
    container.innerHTML = responseText;
    let similarity_regex = new RegExp("^([0-9][0-9]?[0-9]?\.?[0-9]?[0-9]?)%");
    let urls = [];
    const resulttablecontent = container.querySelectorAll(".resulttablecontent");
    container = [...resulttablecontent].filter(e => {
        let first_sim = e.querySelector(".resultsimilarityinfo").textContent;
        let match = similarity_regex.exec(first_sim);
        if (match.length == 2 && Number(match[1]) >= Number(SauceNaoSimilarity)) return true;
        return false;
    });
    container.forEach(elem => {
        elem.querySelectorAll("a").forEach(e => {
            let final_url = e.href.replace(extprefix, "https://");
            //filter out URLS we don't want
            if (final_url.indexOf("pixiv.net/en/users/") == -1 && final_url.indexOf("pixiv.net/users/") == -1 && final_url.indexOf("pixiv.net/member.php?") == -1 && final_url.indexOf("saucenao.com") == -1 && final_url.indexOf("seiga.nicovideo.jp/user/illust/") == -1 && final_url.indexOf("nijie.info/members.php") == -1) {
                urls.push(final_url);
            }
        });
    });
    return urls;
}

function iqdbUrlFilter(responseText, extprefix, IQDBSimilarity) {
    let container = document.createElement('div');
    container.innerHTML = responseText;
    let similarity_regex = new RegExp("[^0-9]([0-9][0-9]?[0-9]?\.?[0-9]?[0-9]?)% similarity");
    let urls = [];
    container_best = [...containsSelector(container, "table", 'Best match')].filter(function(e) {
        var match = similarity_regex.exec(e.textContent);
        if (match.length == 2 && Number(match[1]) >= Number(IQDBSimilarity)) return true;
        return false;
    });
    if(container_best.length > 0)
    {
        container_best[0].querySelectorAll("a").forEach(function(e) {
            var final_url = e.href.replace(extprefix, "https://");
            urls.push(final_url);
        });
    }
    container_additional = [...containsSelector(container, "table", 'Additional match')].filter(function(e) {
        var match = similarity_regex.exec(e.textContent);
        if (match.length == 2 && Number(match[1]) >= Number(IQDBSimilarity)) return true;
        return false;
    });
    container_additional.forEach(function(elem) {
        elem.querySelectorAll("a").forEach(function(e) {
            var final_url = e.href.replace(extprefix, "https://");
            urls.push(final_url);
        });
    });
    container_possible = [...containsSelector(container, "table", 'Possible match')].filter(function(e) {
        var match = similarity_regex.exec(e.textContent);
        if (match.length == 2 && Number(match[1]) >= Number(IQDBSimilarity)) return true;
        return false;
    });
    container_possible.forEach(function(elem) {
        elem.querySelectorAll("a").forEach(function(e) {
            var final_url = e.href.replace(extprefix, "https://");
            urls.push(final_url);
        });
    });
    return urls;
}

function isImageURL(str) {
    return /.*\.(jpg|png|jpeg|bmp|gif|flif|heif|heic|webp|djvu|tiff|tif|jxl|avif)$/.test(str.toLowerCase());
}

function get_div_bkg_image(div) {
    var bg_url = div.style.backgroundImage;
    // ^ Either "" or url("...urlhere..")
    bg_url = /^url\((['"]?)(.*)\1\)$/.exec(bg_url);
    bg_url = bg_url ? bg_url[2] : ""; // If matched, retrieve url, otherwise ""
    return bg_url;
}

function copyLinksUrlFilter(url, body, extprefix, image_mode, runtimeid) {
    let container = document.createElement('div');
    container.innerHTML = body;

    let uuid_regex = new RegExp("^moz-extension://[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}/");
    let urls = [];
    if (image_mode) {
        let tmp_urls = [];
        container.querySelectorAll("img").forEach(function(e) {
            tmp_urls.push(e.src);
        });
        container.querySelectorAll("a").forEach(function(e) {
            if (isImageURL(e.href)) tmp_urls.push(e.href);
            [...e.children].forEach(function(elem) {
                if (elem.tagName == "DIV") {
                    var bkgname = get_div_bkg_image(elem);
                    if (bkgname != "") tmp_urls.push(bkgname);
                }
            });
        });
        for (var i = 0; i < tmp_urls.length; i++) {
            var final_url = tmp_urls[i].replace(extprefix + runtimeid + "/", url);
            if (extprefix.startsWith("moz")) final_url = final_url.replace(uuid_regex, url);
            if (final_url.length > 0 && final_url.indexOf(extprefix) == -1 && final_url.indexOf("_generated_background_page.html") == -1)
                urls.push(final_url);
        }
    } else {
        container.querySelectorAll("a").forEach(function(e) {
            var final_url = e.href.replace(extprefix + runtimeid + "/", url);
            if (extprefix.startsWith("moz")) final_url = final_url.replace(uuid_regex, url);
            if (final_url.length > 0 && final_url.indexOf(extprefix) == -1 && final_url.indexOf("_generated_background_page.html") == -1)
                urls.push(final_url);
        });
    }
    return urls;
}

function handleOffscreenRequest(request) {
    if (request.what == "copyToClipboard") {
        copyToClipboard(request.text);
        return {};
    } else if(request.what == "parseIQDB")
    {
        return {urls: iqdbUrlFilter(request.responseText, request.extprefix, request.IQDBSimilarity)};
    } else if(request.what == "parseSauceNao")
    {
        return {urls: saucenaoUrlFilter(request.responseText, request.SauceNaoSimilarity, request.extprefix)};
    } else if(request.what == "parseLinks")
    {
        return {urls: copyLinksUrlFilter(request.url, request.body, request.extprefix, request.image_mode, request.runtimeid)};
    }
}

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if (chrome.runtime.lastError) {
        console.log(chrome.runtime.lastError.message);
    }
    sendResponse(handleOffscreenRequest(request));
    return false;
});
