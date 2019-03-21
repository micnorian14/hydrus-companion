# Hydrus Companion
Browser extension for Hydrus.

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
* Look up images on various reverse image search sites
* Supports using multiple Hydrus clients and switching between them

## Make API Key and Turn it on

1.  Navigate to your Client API under Services>Review Services
2.  Click Add>manually on the Client API
3.  Tick the box for `add urls for processing` or all the boxes.
4.  Name the API rule and copy the access key (API KEY)
5.  Make sure your API is turned on under Services>Manage Services>client api. The `do not run client api service` needs to be UNTICKED.

## Installation on Chrome and derivatives

1. Clone this repo.
2. Open the [Extensions page](chrome://extensions/) in your browser, enable developer mode.
3. Click on the button for loading unpacked extensions (top left), select the hydrus-companion directory to install it.
4. Open the options page of the extension and set your API KEY and API URL.

Note: developer mode can be turned off after step 3.

To update, just do git pull then go to your browser's Extensions and reload the extension. You will need to reload your tabs opened before the update to get the extension working correctly on those pages.

## Installation on Firefox (signed xpi)

0. Open the extensions page in Firefox, then use the 'install add-ons from file' menu.

## Installation on Firefox (running from git source)

0. The addon should work on Firefox, but it isn't really tested. The Chrome version is recommended. A nightly/developer or unbranded edition of Firefox is required, since otherwise
there is no way to install unsigned addons (fuck you, Mozilla!). Unbranded builds are the same as regular Firefox except for the lack of branding and that you can disable the
extension signing requirement, see [here](https://wiki.mozilla.org/Add-ons/Extension_Signing#Unbranded_Builds).
1. Clone this repo.
2. Delete manifest.json, then rename firefox-manifest.json to manifest.json
3. Zip the contents of the hydrus-companion directory (but not the directory itself!) and change the extension of the zip file to xpi.
4. Set xpinstall.signatures.required to false in Firefox about:config
5. Go to the extensions page and use the load extension from file option to load the xpi.

## Browser-specific limitations

#### Firefox

0. There seems to be no UI in Firefox currently to configure extension shortcuts. You either have to manually edit manifest.json in the extension source, or
wait for the next Firefox release (66) which should have this feature.
1. You won't get specific error messages about problems in the menu configuration (it will still show a message below the save button if it could save the config or not).
2. Many features (especially those that send files/URLs to Hydrus) will not work on empty or special browser pages (like the about:* pages) or if the current active page
is such a page.
3. ascii2d lookup doesn't work on Firefox (it's a Firefox bug: [https://bugzilla.mozilla.org/show_bug.cgi?id=1344465](https://bugzilla.mozilla.org/show_bug.cgi?id=1344465)).

#### Chrome and derivatives

0. The 'tab' context is not supported by the Chrome engine, so you can't add menu items to the context menu you get when you right click on tabs.
1. The 'send selected tabs to Hydrus' action might not work, proper support for tab selection seems to be missing/buggy in the extension API.

## Note on menu configuration

The default menu configuration mainly serves as an example. It is not intended to be used as is. You should review and customize it as you see fit.

## Shortcuts

Shortcuts are not configured in Hydrus Companion's options page, but in the browser-wide extension shortcut page.
On Chrome based browsers, open the Extensions page and use the top left menu button (next to the "Extensions" text) to switch to the shortcuts page.

## Page status info

Various status messages may appear on the toolbar icon:

* no status text: no connection to Hydrus or the current tab has invalid URL
* ???: Hydrus does not recognize this URL
* Post: Hydrus recognizes this URL as a post page
* File: Hydrus recognizes this URL as a file URL
* Gall: Hydrus recognizes this URL as a gallery page
* Watch: Hydrus recognizes this URL as a watcher page
* Checkmark with green background: there are one or more files in your Hydrus with this URL ("you already have this")
* X with red background: there are one or more deleted files in your Hydrus with this URL ("you deleted this")
* Checkmark and X with yellow background: there are both deleted and non-deleted files with this URL in your Hydrus

## TODO

#### Can be done with current API:

####  Needs extended API:
* "Create subscription from this page" button
* Generate/send cookies.txt to hydrus
* Similarity based image lookup
* Tag cloud (needs API to open search pages in Hydrus)

## License

GPLv3+.
