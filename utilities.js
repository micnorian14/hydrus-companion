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

document.querySelectorAll('.expander').forEach(elem => {
    const expandId = elem.dataset.expandId;
    elem.addEventListener('click', function () {
        const toggleElem = document.getElementById(expandId)

        if (toggleElem) {
            toggleElem.classList.toggle('hidden')
        }
    })
})

function refresh_current_urls() {
    var result = "";
    chrome.tabs.query({
        currentWindow: true
    }, function(tabs) {
        for (var i = 0; i < tabs.length; ++i) {
            result += tabs[i].url + "\n";
        }
        document.getElementById('CurrentURLs').value = result;
    });
}

function refresh_current_titles() {
    var result = "";
    chrome.tabs.query({
        currentWindow: true
    }, function(tabs) {
        for (var i = 0; i < tabs.length; ++i) {
            result += tabs[i].title + "\n";
        }
        document.getElementById('CurrentTitles').value = result;
    });
}

function html_links() {
    let urls = document.getElementById('CurrentURLs').value.split("\n");
    let urls_html = '';
    for(var i = 0; i < urls.length; i++) {
        let url_trimmed = urls[i].trim();
        if(url_trimmed.length > 0) {
            urls_html += `<a href="${url_trimmed}">${url_trimmed}</a><br>`;
        }
    }
    document.getElementById('html_link_list').textContent = urls_html;
}

function open_urls() {
    var urls_raw = document.getElementById("OpenURLs").value.split("\n");
    var urls = [];
    var delay = Number(document.getElementById("OpenURLDelay").value) * 1000;
    for (var i = 0; i < urls_raw.length; ++i) {
        if (urls_raw[i].trim().length > 0) {
            urls.push(urls_raw[i].trim());
        }
    }
    chrome.runtime.sendMessage({
        what: "openURLsWithDelay",
        urls: urls,
        delay: delay
    });
}

var hashProgressAll = 0;
var hashProgressDone = 0;

function hashOperationStarted() {
    hashProgressAll++;
    updateHashProgress();
}

function hashOperationDone() {
    hashProgressDone++;
    updateHashProgress();
}

function updateHashProgress() {
    var progress = document.getElementById('HashProgress');
    if (hashProgressAll > 0) {
        progress.textContent = 'Progress: ' + (Math.round((hashProgressDone / hashProgressAll) * 100 * 100) / 100).toString() + '%'
    } else {
        progress.textContent = '';
    }
}

function parseServiceKeyMappingsForUtilities(mappings) {
  if(typeof mappings !== 'string') return mappings || {};
  let mapping = {};
  for(let line of mappings.split('\n')) {
    line = line.trim();
    if(line.length === 0 || line.indexOf(":") === -1) continue;
    let split_line = line.split(":");
    let key = split_line.pop().trim();
    mapping[split_line.join(":").trim()] = key;
  }
  return mapping;
}

// Find the file_metadata 'tags' entry for a tag service name. Hydrus keys this object by
// service key; the per-entry 'name' field is deprecated, so resolve the name through the
// user's tag service name/key mappings first and only fall back to 'name' for older setups.
function findTagServiceEntry(tags_obj, tag_service, serviceKeyMappings) {
  if(!tags_obj) return null;
  const key = parseServiceKeyMappingsForUtilities(serviceKeyMappings)[tag_service];
  if(key && tags_obj.hasOwnProperty(key)) return tags_obj[key];
  for(const service of Object.keys(tags_obj)) {
    if(tags_obj[service] && tags_obj[service].name === tag_service) return tags_obj[service];
  }
  return null;
}

function hasTagServiceWithNameAndCurrentStorageTags(tags_obj, tag_service, serviceKeyMappings) {
  const entry = findTagServiceEntry(tags_obj, tag_service, serviceKeyMappings);
  return !!(entry && entry.storage_tags && entry.storage_tags.hasOwnProperty("0"));
}

function remove_tags_from_file_service_if_needed(file_metadata, hash, tag_service, is_remote_service, namespace, remove_num, remove_nonnum, apiurl, apikey, timeout, new_tag, serviceKeyMappings, keep_tags = []) {
    if (file_metadata && file_metadata.hasOwnProperty("tags") && hasTagServiceWithNameAndCurrentStorageTags(file_metadata.tags, tag_service, serviceKeyMappings))
    {
        let tags = findTagServiceEntry(file_metadata.tags, tag_service, serviceKeyMappings).storage_tags["0"];
        for (var i = 0; i < tags.length; ++i) {
            if (tags[i] != new_tag && !keep_tags.includes(tags[i])) {
                let unnamespaced_numeric = namespace == "" && RegExp("^[0-9]+$").test(tags[i]);
                let namespaced_numeric = namespace != "" && RegExp("^" + escapeRegExp(namespace) + ":[0-9]+$").test(tags[i]);
                let namespaced_nonnumeric = namespace != "" && !namespaced_numeric && RegExp("^" + escapeRegExp(namespace) + ":.*$").test(tags[i]);
                let unnamespaced_nonnumeric = namespace == "" && !unnamespaced_numeric;
                if ((remove_num && (unnamespaced_numeric || namespaced_numeric)) || (remove_nonnum && (unnamespaced_nonnumeric || namespaced_nonnumeric))) {
                    hashOperationStarted();
                    chrome.runtime.sendMessage({
                        what: "removeTagFromService",
                        hash: hash,
                        tag_service: tag_service,
                        remote_service: is_remote_service,
                        tag: tags[i],
                        apiurl: apiurl,
                        apikey: apikey,
                        timeout: timeout,
                        serviceKeyMappings: serviceKeyMappings
                    }, function(res) {
                        hashOperationDone();
                    });
                }
            }
        }
    }
}

// "series:example, Chapter:1" -> ["series:example", "chapter:1"] (Hydrus stores tags lowercase).
function parseSeqTaggerExtraTags(text) {
    const tags = [];
    for (const part of String(text || '').split(',')) {
        const tag = part.trim().toLowerCase();
        if (tag && !tags.includes(tag)) tags.push(tag);
    }
    return tags;
}

//Loosely based on a Python script by Koto, thanks!
function do_seq_tagging() {
    hashProgressAll = 0;
    hashProgressDone = 0;
    withCurrentClientCredentials(function(items) {
        var replace_existing = document.getElementById("HashReplaceExisting").checked;
        var replace_existing_non_numeric = document.getElementById("HashReplaceExistingNonNumeric").checked;
        var local_tag_services = document.getElementById("HashLocalTagservices").value.split(",");
        var remote_tag_services = document.getElementById("HashRemoteTagservices").value.split(",");
        var start = document.getElementById("HashStart").value;
        var hashes = document.getElementById("Hashes").value.replace(/^sha256:/gm,"").split("\n");
        var namespace = document.getElementById("HashNamespace").value.trim();
        // Optional extra tags added to every file; never removed by the replace options.
        var extra_tags = parseSeqTaggerExtraTags(document.getElementById("HashExtraTags").value);
        hc_storage_set({
            SeqTReplaceExisting: replace_existing,
            SeqTReplaceExistingNonNumeric: replace_existing_non_numeric,
            SeqTLocalTagServices: document.getElementById("HashLocalTagservices").value,
            SeqTRemoteTagServices: document.getElementById("HashRemoteTagservices").value,
            SeqTStart: start,
            SeqTNamespace: namespace,
            SeqTExtraTags: document.getElementById("HashExtraTags").value
        });
        for (var i = 0; i < hashes.length; ++i) {
            var hash = hashes[i].trim();
            if (hash == "") continue;
            var new_tag = start.toString();
            if (namespace != "") new_tag = namespace + ":" + new_tag;
            if (replace_existing || replace_existing_non_numeric) {
                var wrapper = function(hash, new_tag) {
                    hashOperationStarted();
                    chrome.runtime.sendMessage({
                            what: "fileMetadataLookup",
                            hash: hash,
                            apiurl: items.APIURL,
                            apikey: items.APIKey,
                            timeout: items.NetworkTimeout
                        },
                        function(file_metadata) {
                            hashOperationDone();
                            for (var j = 0; j < local_tag_services.length; ++j) {
                                var tag_service = local_tag_services[j].trim();
                                if (tag_service == "") continue;
                                remove_tags_from_file_service_if_needed(file_metadata, hash, tag_service, false, namespace, replace_existing, replace_existing_non_numeric, items.APIURL, items.APIKey, items.NetworkTimeout, new_tag, items.ServiceKeyMappings, extra_tags);
                            }
                            for (j = 0; j < remote_tag_services.length; ++j) {
                                tag_service = remote_tag_services[j].trim();
                                if (tag_service == "") continue;
                                remove_tags_from_file_service_if_needed(file_metadata, hash, tag_service, true, namespace, replace_existing, replace_existing_non_numeric, items.APIURL, items.APIKey, items.NetworkTimeout, new_tag, items.ServiceKeyMappings, extra_tags);
                            }
                        });
                }
                wrapper(hash, new_tag);
            }
            for (var j = 0; j < local_tag_services.length; ++j) {
                var tag_service = local_tag_services[j].trim();
                if (tag_service == "") continue;
                for (const tag_to_add of [new_tag].concat(extra_tags)) {
                    hashOperationStarted();
                    chrome.runtime.sendMessage({
                        what: "addTagToService",
                        tag: tag_to_add,
                        remote_service: false,
                        hash: hash,
                        apiurl: items.APIURL,
                        apikey: items.APIKey,
                        tag_service: tag_service,
                        timeout: items.NetworkTimeout,
                        serviceKeyMappings: items.ServiceKeyMappings
                    }, function(res) {
                        hashOperationDone();
                    });
                }
            }
            for (j = 0; j < remote_tag_services.length; ++j) {
                tag_service = remote_tag_services[j].trim();
                if (tag_service == "") continue;
                for (const tag_to_add of [new_tag].concat(extra_tags)) {
                    hashOperationStarted();
                    chrome.runtime.sendMessage({
                        what: "addTagToService",
                        tag: tag_to_add,
                        remote_service: true,
                        hash: hash,
                        apiurl: items.APIURL,
                        apikey: items.APIKey,
                        tag_service: tag_service,
                        timeout: items.NetworkTimeout,
                        serviceKeyMappings: items.ServiceKeyMappings
                    }, function(res) {
                        hashOperationDone();
                    });
                }

            }
            start++;
        }
    });
}

function test_lookup() {
  const url = document.getElementById("InlineLookupTestURL").value;
  withCurrentClientCredentials(function(items) {
    chrome.runtime.sendMessage({
              what: "fileStatusLookup",
              api: items.PrimaryAPI,
              url: url,
              apiurl: items.PrimaryURL,
              apikey: items.PrimaryKey,
              timeout: 2000,
              no_replacements: false
    },
    function(response) {
      document.getElementById('InlineLookupDebugResults').innerText = JSON.stringify(response, null, 4);
    });
  });
}

document.getElementById('open_urls').addEventListener('click', open_urls);
document.getElementById('refresh_current_urls').addEventListener('click', refresh_current_urls);
document.getElementById('refresh_current_titles').addEventListener('click', refresh_current_titles);
document.getElementById('html_links').addEventListener('click', html_links);
document.getElementById('do_seq_tagging').addEventListener('click', do_seq_tagging);
document.getElementById('TestInlineLookup').addEventListener('click', test_lookup);
refresh_current_urls();
refresh_current_titles();

hc_storage_get({SaveValuesInSequentialTagger: DEFAULT_SAVE_VALUES_IN_SEQUENTIAL_TAGGER}, (items) => {
    if(items.SaveValuesInSequentialTagger) {
        hc_storage_get({
            SeqTReplaceExisting: true,
            SeqTReplaceExistingNonNumeric: false,
            SeqTLocalTagServices: "my tags",
            SeqTRemoteTagServices: "",
            SeqTStart: 1,
            SeqTNamespace: "page",
            SeqTExtraTags: ""
        }, (taggerSettings) => {
            document.getElementById("HashReplaceExisting").checked = taggerSettings.SeqTReplaceExisting;
            document.getElementById("HashReplaceExistingNonNumeric").checked = taggerSettings.SeqTReplaceExistingNonNumeric;
            document.getElementById("HashLocalTagservices").value = taggerSettings.SeqTLocalTagServices;
            document.getElementById("HashRemoteTagservices").value = taggerSettings.SeqTRemoteTagServices;
            document.getElementById("HashStart").value = taggerSettings.SeqTStart;
            document.getElementById("HashNamespace").value = taggerSettings.SeqTNamespace;
            document.getElementById("HashExtraTags").value = taggerSettings.SeqTExtraTags;
        });
    }
});

// Tag autocomplete for the extra tags field (/add_tags/search_tags). Optional: if
// Hydrus is unreachable or the key lacks the permission, no suggestions are shown.
let seqTagAutocompleteDisabled = false;
let seqTagCredentialsPromise = null;

function seqTagCredentials() {
    if (!seqTagCredentialsPromise) {
        seqTagCredentialsPromise = new Promise(resolve => withCurrentClientCredentials(resolve));
    }
    return seqTagCredentialsPromise;
}

async function fetchSeqTagSuggestions(query) {
    if (seqTagAutocompleteDisabled) return [];
    const items = await seqTagCredentials();
    const firstLocalService = document.getElementById('HashLocalTagservices').value.split(',')[0];
    const result = await hcSearchHydrusTags(items.APIURL, items.APIKey, query, {
        tagServiceKey: hcTagServiceKeyForName(items.ServiceKeyMappings, firstLocalService),
        limit: 15
    });
    if (!result.ok) {
        if (result.permissionDenied) seqTagAutocompleteDisabled = true;
        return [];
    }
    return result.tags;
}

hcAttachTagAutocomplete(document.getElementById('HashExtraTags'), {
    fetchTags: fetchSeqTagSuggestions,
    delay: 220
});
