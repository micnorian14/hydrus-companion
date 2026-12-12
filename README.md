# Hydrus Companion (Vivaldi / Chromium fork)

Browser extension for [Hydrus Network](https://github.com/hydrusnetwork/hydrus).

This is a maintained fork of [prkc/hydrus-companion](https://gitgud.io/prkc/hydrus-companion), modernized for current
Chromium-based browsers (Manifest V3). It aims to be a drop-in upgrade: existing menu configurations, options, and
themes carry over unchanged, alongside new quality-of-life features and under-the-hood reliability improvements.

## What's new in this fork

* **Dark-by-default UI** — Options, popup, and help pages default to a dark theme, with a Dark / Light color mode
  toggle in Options. Custom themes in `themes/` remain supported and are lazy-loaded only when selected.
* **Domain-based Hydrus page routing** — Automatically route sent URLs to an open Hydrus URL Import or Watcher page
  whose name matches the URL's host or domain, falling back to your configured default page when nothing matches. You
  can also use the `%DOMAIN%` placeholder in your Default Page or menu `target_page_name` fields (for example,
  `Imports - %DOMAIN%` expands to `Imports - example.com`).
* **One-click Hydrus API setup helpers** — Request a new Client API access key directly from Hydrus in Options
  (`/request_new_permissions`), fetch your tag service mappings with one click, and pick your default target page from
  currently open Hydrus URL Import and Watcher pages (`/manage_pages/get_pages`).
* **Live Hydrus tag autocomplete** — Tag prompts offer live autocomplete suggestions from your Hydrus client
  (`/add_tags/search_tags`) when the "search for files / tags" API permission is enabled, and fall back cleanly when it
  is not.
* **Cloudflare 403 troubleshooting aids** — Manually sending cookies that include `cf_clearance` adds a short
  User-Agent tip to the notification (can be turned off in Options), the Options page has a collapsible "Getting 403
  errors after sending cookies?" guide, and the `set_user_agent` menu action accepts `domain = "current_base"` to
  target the current site's base domain (for example `sub.example.com` becomes `example.com`).
* **Modernized Manifest V3 internals** — Modular ES-module service worker (`bg/`), real request timeouts with surfaced
  Hydrus error details, `MutationObserver` + open Shadow DOM support for inline link/image badges (replacing polling),
  HTTPS reverse image search links including Google Lens, and a 158-test unit suite (`npm test`) with ESLint 10.

## Core features

* Highly configurable context menus, popup buttons, and keyboard shortcuts (100% user-defined menu config)
* Live page status indicator on the toolbar icon (see [Page status info](#page-status-info))
* Send the current page, link, or image to Hydrus, optionally with predefined or prompted tags and a specific target page
* Send the current tab, all tabs, tabs to the left/right, or tabs matching a URL/title filter
* Hover + shortcut to send links, or send all links from a text selection
* Highlight links and images already in Hydrus
* Look up images on IQDB and/or SauceNao and automatically send results to Hydrus, or open reverse image searches on
  IQDB, SauceNao, TinEye, Google Lens, Yandex, and more
* Switch between multiple Hydrus clients

## Supported browsers

This fork targets Chromium-based browsers (Manifest V3, Chromium 116 or newer), with **Vivaldi** as the primary test
target. Chrome, Chromium, Brave, Edge, and ungoogled-chromium should work the same way.

Firefox is **not supported** by this fork.

## Installation (Vivaldi / Chromium-based browsers)

Hydrus Companion is not distributed through the Chrome Web Store. It is installed as an unpacked extension directly
from this GitHub repository, with no build step required.

1. Clone this repository, or download it as a ZIP from GitHub and extract it.
2. Open your browser's Extensions page: `vivaldi://extensions` in Vivaldi, or `chrome://extensions` in Chrome and most
   other Chromium-based browsers.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the `hydrus-companion` folder (the one containing `manifest.json`).
5. Connect the extension to Hydrus (see [Basic setup](#basic-setup---connecting-to-hydrus) below).

Some browsers show a reminder about extensions running in developer mode. This is expected for unpacked extensions and
does not affect how Hydrus Companion works.

### Updating

Run `git pull` (or download the repository again), then click the reload button on the extension's card on the
Extensions page. Reload any tabs that were open before the update so the extension reconnects cleanly.

### Switching from the original Hydrus Companion

1. In the original extension's options page, click **Export as JSON** and save the file.
2. Remove (or disable) the original extension on the Extensions page.
3. Install this fork as described above.
4. In this fork's options page, click **Import from JSON** and select the saved file.

Your menu configuration, Hydrus clients, tag service mappings, and other settings carry over unchanged.

## Basic setup - connecting to Hydrus

1. Enable the Client API in Hydrus under **Services > Manage services > Client API** (tick **run the client api?**).
2. Open Hydrus Companion's options page and enter your Hydrus Client API URL (default `http://127.0.0.1:45869`).
3. Connect with an API key using either method:
   * **Automatic (recommended):** Click **Request API key from Hydrus** in Options, then approve the pending request
     in Hydrus under **Services > Review services > Client API**.
   * **Manual:** In Hydrus under **Services > Review services > Client API**, click **Add > Manually**, tick the
     permissions you want (at least **add urls for processing** for basic sending; **manage pages** for page routing
     and page fetching; **search for files** for tag autocomplete), and paste the key into Options.
4. Save your settings.

### Tag service mappings

Hydrus Companion refers to tag services by name in its configuration and maps each name to the service key Hydrus uses.
In the options page you can either:

* click **Fetch services from Hydrus** to list the tag services of the active Hydrus client and add them with one click,
  or
* enter service names and keys manually.

### Domain-based page routing

You can route sent URLs into per-site Hydrus pages automatically in two ways:

* **Auto-match open pages by domain:** Enable **Auto-match open Hydrus pages by domain** in Options. When sending a
  URL, Hydrus Companion checks your open Hydrus URL Import and Watcher pages (cached briefly to avoid extra API calls)
  and picks the best match for the URL's host or domain, preferring URL Import pages over Watcher pages on a tie and
  falling back to your Default Page if nothing matches.
* **`%DOMAIN%` placeholder:** Use `%DOMAIN%` in your Default Page or in any menu item's `target_page_name` (for
  example, `Imports - %DOMAIN%`) to target or create a page named after the URL's domain.

You can also click **Fetch open pages** next to Default Page in Options to pick from your currently open Hydrus URL
Import and Watcher pages.

### Cloudflare 403s after sending cookies

Sending browser cookies does not change Hydrus's `User-Agent` or Python TLS fingerprint, so Cloudflare-protected
sites can still return `403` even with a fresh `cf_clearance` cookie. When that happens, try either:

* **Per-domain default User-Agent:** Set `User-Agent` to `Mozilla/5.0 (compatible; Hydrus Client)` for that domain
  in Hydrus under **Network > Data > Manage HTTP headers**, or use a `set_user_agent` menu action with
  `domain = "current_base"` and `user_agent = ""` (included in the default popup menu on new installs).
* **Browser User-Agent + `curl_cffi`:** For sites that require a browser `User-Agent` alongside `cf_clearance`,
  match your browser's User-Agent and check Hydrus's `curl_cffi` option under **File > Options > Connection**.
## Note on menu configuration

The default menu configuration mainly serves as an example and is meant to be customized. See the built-in help pages
linked from the extension's Options page for full menu configuration documentation.

## Shortcuts

Keyboard shortcuts are configured in your browser's extension shortcuts page rather than in Hydrus Companion's options:
`vivaldi://extensions/shortcuts` in Vivaldi, or `chrome://extensions/shortcuts` in Chrome and most other Chromium-based
browsers.

## Page status info

Various status badges may appear on the toolbar icon:

* **No status text:** No connection to Hydrus, or the current tab does not have a supported URL
* **`???`:** Hydrus does not recognize this URL
* **`Post`:** Hydrus recognizes this URL as a post page
* **`File`:** Hydrus recognizes this URL as a file URL
* **`Gall`:** Hydrus recognizes this URL as a gallery page
* **`Watch`:** Hydrus recognizes this URL as a watcher page
* **Checkmark (green):** One or more files in your Hydrus database match this URL (already saved)
* **X (red):** One or more deleted files in your Hydrus database match this URL
* **Checkmark and X (yellow):** Both active and deleted files match this URL (for example, a multi-image post where you
  kept some files and deleted others)

## Development

The extension has no build step: the repository folder is loaded unpacked directly, and end users never need Node.js or
`npm install`. The tooling below is only for contributors.

```bash
npm install      # dev tools only (ESLint, jsdom)
npm run lint     # ESLint 10: undefined variables, duplicate keys, unreachable code, bad imports, ...
npm test         # 158 unit tests (Node's built-in test runner, no network access)
```

The service worker is a native ES module (`background.js` plus the modules in `bg/`). `common.js` is shared with the
extension pages and the content script, so it stays a classic script and reaches the service worker through
`bg/common.js`.

## Credits

Hydrus Companion was created by [prkc](https://gitgud.io/prkc/hydrus-companion). This repository is a modified version
of that project; see the git history for the changes made in this fork.

## License

GPLv3+ (GNU General Public License, version 3 or any later version). See `LICENSE.txt` for the full text. This fork is
distributed under the same license as the original project.
