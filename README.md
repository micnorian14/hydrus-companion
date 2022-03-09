# Hydrus Companion
Browser extension for Hydrus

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

## Installation on Chrome and derivatives (tested on Chrome, Chromium and Vivaldi)

1. Clone or download this repo
2. Open the [Extensions page](chrome://extensions/) in your browser, enable developer mode
3. Click on the button for loading unpacked extensions (top left), select the hydrus-companion directory to install it
4. Do the basic setup procedure to connect the extension to Hydrus (see below)
5. (Optional) If you get annoying messages about using unpacked/dev mode extension, see the end of this document for a potential fix.

To update, just do git pull (or redownload the repo), then go to your browser's Extensions page and reload the extension. You will need to reload any tabs opened before the update to get the extension working correctly on those pages.

If you use Chrome, it will probably nag you about using an unpacked extension not from the Chrome Store. The extension is not on the store because the only
way to get on the store involves having a Google account and sharing your personal data (payment details) with Google, which I refuse to do.
I recommend that you use Vivaldi, ungoogled-chromium or another Chrome-based browser which is less of a locked down spyware than Chrome itself.

## ~~Installation on Chrome and derivatives (unofficial version from the Google Web Store)~~

Hydrus Companion can no longer be installed from the Chrome store because Google rejected all further updates without any particular explanation and there is nothing we can do about this since they just send the same
generic reply every time. This means that the version there was outdated and since there is no way to update it, we had to remove it.
Fuck you Google go die in a fucking fire and rot in hell.

~~There is an unofficial (but approved) version on the Google Web Store [available here](https://chrome.google.com/webstore/detail/hydrus-companion-unoffici/mbikncjoldmmpfjlmpnjcpfchdmdconj).
I don't control this version and don't review the code, however the uploader did ask me before publishing and it is being published with my approval. The only change from the original version found in this repo should be the removal of some offensive language to avoid being banned by oversensitive Google reviewers. The version number might also be slightly different due to technical reasons.
The source code for this unofficial version is [here](https://github.com/mserajnik/hydrus-companion-unofficial).~~

## Firefox (unsupported)

### WARNING

**Firefox is no longer officially supported.** Since for now the code still appears to work on Firefox, unsigned xpi files are still provided in this repo, but I do not test them and will not be fixing Firefox-specific bugs (but patches are accepted).

### Installation on Firefox (unsigned xpi)

0. A nightly/developer or unbranded edition of Firefox is required, since otherwise there is no way to install unsigned addons (fuck you, Mozilla!). Unbranded builds are the same as regular Firefox except for the lack of branding and that you can disable the
extension signing requirement, see [here](https://wiki.mozilla.org/Add-ons/Extension_Signing#Unbranded_Builds)
1. Download the latest signed .xpi file from the firefox-xpi subfolder of this repository
2. Open the extensions page in Firefox, then use the 'Install Add-on From File...' item from the gear menu
3. Do the basic setup procedure to connect the extension to Hydrus (see below)

### Installation on Firefox (running from git source)

0. A nightly/developer or unbranded edition of Firefox is required, since otherwise there is no way to install unsigned addons (fuck you, Mozilla!). Unbranded builds are the same as regular Firefox except for the lack of branding and that you can disable the
extension signing requirement, see [here](https://wiki.mozilla.org/Add-ons/Extension_Signing#Unbranded_Builds)
1. Clone this repo
2. Delete manifest.json (it's for Chrome), then rename firefox-manifest.json to manifest.json
3. Zip the contents of the hydrus-companion directory (but not the directory itself!) and change the extension of the zip file to xpi
4. Set xpinstall.signatures.required to false in Firefox about:config
5. Go to the extensions page and use the 'load extension from file' option to load the xpi
6. Do the basic setup procedure to connect the extension to Hydrus (see below)

## Basic setup - connecting the extension to Hydrus

1. Enable the client API in Hydrus under services > manage services > client api: the 'do not run client api service' needs to be UNTICKED
2. Navigate to your client API under services > review services
2. Click add > manually on the client API
3. Tick all the boxes (or at least the 'add urls for processing' permission for basic functionality)
4. Copy the API access key into Hydrus Companion's options page and save it

## Browser-specific limitations

#### Firefox

0. You have to use at least version 66 of Firefox to be able to configure shortcuts, older versions simply don't have this feature exposed on the UI
1. Many features (especially those that send files/URLs to Hydrus) will not work on empty or special browser pages (like the about:* pages) or if the current active page is such a page

#### Chrome and derivatives

0. The 'tab' context is not supported by the Chrome engine, so you can't add menu items to the context menu you get when you right click on tabs
1. The 'send selected tabs to Hydrus' action might not work, proper support for tab selection seems to be missing/buggy in the Chromium extension API

## Note on menu configuration

The default menu configuration mainly serves as an example. It is not intended to be used as is. You should review and customize it as you see fit.
See the documentation included with the extension for details.

## Shortcuts

Shortcuts are not configured in Hydrus Companion's options page, but in the browser-wide extension shortcut page.
On Chrome based browsers, open the Extensions page and use the top left menu button (next to the "Extensions" text) to switch to the shortcuts page.
On Firefox, use the gear menu on the Extensions page and select the 'Manage Extension Shortcuts' item.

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

## License

GPLv3+.

## Potential fix for Chrome and Chrome-based browsers bitching about running the extension in unpacked/developer mode

The following instructions to get rid of the annoying message about developer mode were contributed by a user on Discord (thanks):

```
chrome for windows:
1. add the extension to chrome (with developer mode on)
2. copy the extension id. write this down
3. close chrome
4. open regedit (run: regedit)
    navigate to: Computer\HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Google\Chrome\ExtensionInstallWhitelist
        if any parts of this paths dont exist, create them:
        right-click -> new -> key (be aware the key names are case sensitive)
    once in the ExtensionInstallWhitelist directory (key) right click and add -> new -> string value
    give it the name 1 (one)
    give it the value <your extension id from step 2. above>
5. start chrome. you may have to tinker with enabling the extension from chrome://extensions as it may be forcefully disabled from before the regedit fix.
   just enable it, then disable developer mode. restart chrome again.
   you may see a developer-warning only once and never again. this one warning is likely a chromium bug.

brave for windows:
1. add the extension to brave (with developer mode on)
2. copy the extension id. write this down
3. close brave
4. open regedit (run: regedit)
    navigate to: Computer\HKEY_LOCAL_MACHINE\SOFTWARE\Policies\BraveSoftware\Brave\ExtensionInstallWhitelist
        if any parts of this paths dont exist, create them:
        right-click -> new -> key (be aware the key names are case sensitive)
    once in the ExtensionInstallWhitelist directory (key) right click and add -> new -> string value
    give the string the name "1" (one, as in the number)
    give the string the value <your extension id from step 2 above>
5. start brave. you may have to tinker with enabling the extension from chrome://extensions as it may be forcefully disabled from before the regedit fix.
   just enable it again, then disable developer mode. restart brave again.
   you may see a developer-warning only once and never again. this one warning is likely a chromium bug.
```

Please let me know whether these instructions help solve the issue or not.
