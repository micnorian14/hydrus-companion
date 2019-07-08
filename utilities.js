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

$('.expander').click(function() {
    $('#'+$(this).attr('data-expand-id')).slideToggle();
});

function refresh_current_urls() {
    var result = "";
    chrome.tabs.query({
        currentWindow: true
    }, function(tabs) {
        for(var i = 0; i < tabs.length; ++i) {
            result += tabs[i].url + "\n";
        }
        document.getElementById('CurrentURLs').value = result;
    });
}

function open_urls() {
  var urls_raw = document.getElementById("OpenURLs").value.split("\n");
  var urls = [];
  var delay = Number(document.getElementById("OpenURLDelay").value)*1000;
  for(var i = 0; i < urls_raw.length; ++i) {
      if(urls_raw[i].trim().length > 0) {
          urls.push(urls_raw[i].trim());
      }
  }
    chrome.runtime.sendMessage({
        what: "openURLsWithDelay",
        urls: urls,
        delay: delay
    });
}

function do_seq_tagging() {
    /*
            <textarea id="Hashes" rows="30" cols="80"></textarea><br>
            <label>Namespace: <input type="text" id="HashNamespace" value="page"></label><br>
            <label>Tag services (comma separated): <input type="text" id="HashTagservices" value="local tags"></label><br>
            <label>Starting number: <input id="HashStart" type="number" min="-999999" max="999999" value="1"></input></label><br>
            <button id="do_seq_tagging">Set tags</button>*/
}

document.getElementById('open_urls').addEventListener('click', open_urls);
document.getElementById('refresh_current_urls').addEventListener('click', refresh_current_urls);
document.getElementById('do_seq_tagging').addEventListener('click', do_seq_tagging);
refresh_current_urls();
