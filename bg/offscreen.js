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

// Offscreen document lifecycle (DOM parsing + clipboard), shared by every caller via one in-flight createDocument() promise.
// Part of the MV3 service worker (native ES module, no build step).

export const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';

let offscreen_document_creation = null; // shared in-flight createDocument() promise

// Make sure exactly one offscreen document exists. Concurrent callers share the same
// in-flight creation instead of racing (which made createDocument() throw
// "Only a single offscreen document may be created").
export async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl]
  });
  if (existingContexts.length > 0) return;

  if (!offscreen_document_creation) {
    offscreen_document_creation = chrome.offscreen.createDocument({
      url: OFFSCREEN_DOCUMENT_PATH,
      reasons: ['CLIPBOARD', 'DOM_PARSER'],
      justification: 'Copy text to the clipboard and parse HTML (lookup results, selected links), which a service worker cannot do.'
    }).finally(() => {
      offscreen_document_creation = null;
    });
  }
  await offscreen_document_creation;
}

export function withOffscreenDocument(callback) {
  ensureOffscreenDocument().then(callback, error => {
    console.log('Could not create offscreen document:', error);
    callback(); // the document may still exist (e.g. created by a concurrent call)
  });
}

export function copyToClipboard(str) {
    withOffscreenDocument(() => {
        chrome.runtime.sendMessage({
            'what': 'copyToClipboard',
            'text': str
        });
    });
}
