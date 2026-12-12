# Hydrus Companion (Vivaldi / Chromium fork)

Browser extension for [Hydrus Network](https://github.com/hydrusnetwork/hydrus).

This is a maintained fork of [prkc/hydrus-companion](https://gitgud.io/prkc/hydrus-companion), modernized for current
Chromium-based browsers (Manifest V3). It aims to be a drop-in upgrade: the features, menu configuration, options and
themes work the way long-time users expect, with improved performance, reliability and security.

## Main features

* Highly configurable
* Displays page status on toolbar icon (see below for more info)
* Context menus for sending current page/link/image to Hydrus, optionally with tags (predefined or user input) and to specific target page
* Looking up images on IQDB and/or SauceNao and automatically sending results to Hydrus
* Sending current tab, all tabs, tabs to the left/right, tabs matching URL/title filter to Hydrus
* Send links to Hydrus by hovering + pressing shortcut
* Send all links from selection to Hydrus
* 100% user-defined, highly customizable menu and shortcut system
* Highlight links/images already in Hydrus
* Look up images on various reverse image search sites (IQDB, SauceNao, TinEye, Google Lens, Yandex and more)
* Supports using multiple Hydrus clients and switching between them

## Supported browsers

This fork targets Chromium-based browsers (Manifest V3, Chromium 116 or newer), with **Vivaldi** as the primary
test target. Chrome, Chromium, Brave, Edge and ungoogled-chromium should work the same way.

Firefox is **not supported** by this fork.

## Installation (Vivaldi / Chromium-based browsers)

Hydrus Companion is not distributed through the Chrome Web Store. It is installed as an unpacked extension directly from this GitHub repository.

1. Clone this repo, or download it as a ZIP from GitHub and extract it
2. Open your browser's Extensions page: `vivaldi://extensions` in Vivaldi, `chrome://extensions` in Chrome and most other Chromium-based browsers
3. Turn on **Developer mode**
4. Click **Load unpacked** and select the `hydrus-companion` folder (the one that contains `manifest.json`)
5. Connect the extension to Hydrus (see "Basic setup" below)

Some browsers show a reminder about extensions running in developer mode. This is expected for unpacked extensions and does not affect how Hydrus Companion works.

### Updating

Run `git pull` (or download the repo again), then click the reload button on the extension's card on the Extensions page.
Reload any tabs that were open before the update so the extension works correctly on those pages.

### Switching from the original Hydrus Companion

1. In the original extension's options page, click **Export as JSON** and save the file
2. Remove (or disable) the original extension on the Extensions page
3. Install this fork as described above
4. In this fork's options page, click **Import from JSON** and select the saved file

Your menu configuration, Hydrus clients, tag service mappings and other settings carry over unchanged.

## Basic setup - connecting the extension to Hydrus

1. Enable the client API in Hydrus under services > manage services > client api: the 'run the client api?' needs to be ticked
2. Navigate to your client API under services > review services
3. Click add > manually on the client API
4. Tick all the boxes (or at least the 'add urls for processing' permission for basic functionality)
5. Copy the API access key into Hydrus Companion's options page and save it

### Tag service mappings

Hydrus Companion refers to tag services by name in its configuration, and maps each name to the service key Hydrus uses.
In the options page you can either:

* click **Fetch services from Hydrus** to list the tag services of the current Hydrus client and add them to the mappings with one click, or
* enter the service names and keys manually, as before.

## Note on menu configuration

The default menu configuration mainly serves as an example. It is not intended to be used as is. You should review and customize it as you see fit.
See the documentation included with the extension for details.

## Shortcuts

Shortcuts are not configured in Hydrus Companion's options page, but in the browser-wide extension shortcut page.
In Vivaldi open `vivaldi://extensions/shortcuts`; in Chrome and most other Chromium-based browsers open `chrome://extensions/shortcuts`.

## Page status info

Various status messages may appear on the toolbar icon:

* No status text: no connection to Hydrus or the current tab has invalid URL
* ???: Hydrus does not recognize this URL
* Post: Hydrus recognizes this URL as a post page
* File: Hydrus recognizes this URL as a file URL
* Gall: Hydrus recognizes this URL as a gallery page
* Watch: Hydrus recognizes this URL as a watcher page
* Checkmark with green background: there are one or more files in your Hydrus with this URL ("you already have this")
* X with red background: there are one or more deleted files in your Hydrus with this URL ("you deleted this")
* Checkmark and X with yellow background: there are both deleted and non-deleted files with this URL in your Hydrus (can happen with e.g. pixiv posts with multiple images, where you keep some but also delete some images from the same post)

## Development

The extension has no build step: the repository folder is what you load unpacked, and end users never need
Node.js or `npm install`. The tooling below is only for contributors.

```
npm install      # dev tools only (ESLint, jsdom)
npm run lint     # ESLint: undefined variables, duplicate keys, unreachable code, bad imports, ...
npm test         # unit tests (Node's built-in test runner, no network access)
```

The service worker is a native ES module (`background.js` plus the files in `bg/`). `common.js` is shared with
the extension pages and the content script, so it stays a classic script and reaches the service worker
through `bg/common.js`.

## Credits

Hydrus Companion was created by [prkc](https://gitgud.io/prkc/hydrus-companion). This repository is a modified version of
that project; see the git history for the changes made in this fork.

## License

GPLv3+ (GNU General Public License, version 3 or any later version). See `LICENSE.txt` for the full text.
This fork is distributed under the same license as the original project.
