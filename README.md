# Hydrus Companion
Browser extension for Hydrus.

## Installation on Chrome and derivatives

1. Clone this repo.
2. Open the [Extensions page](chrome://extensions/) in your browser, enable developer mode.
3. Click on the button for loading unpacked extensions (top left), select the hydrus-companion directory to install it.
4. Open up review services in hydrus and make a new API key with URL Processing rights, copy the API key.
5. Open the options page of the extension and set your API key and API URL.
 
Note: developer mode can be turned off after step 3.

To update, just do git pull then go to your browser's Extensions and reload the extension.

## Installation on Firefox (experimental)

0. The addon should work on Firefox, but it isn't really tested. The Chrome version is recommended. A nightly/developer edition of Firefox is required, since otherwise
there is no way to install unsigned addons (fuck you, Mozilla!).
1. Clone this repo.
2. Delete manifest.json, then rename firefox-manifest.json to manifest.json
3. Zip the contents of the hydrus-companion directory (but not the directory itself!) and change the extension of the zip file to xpi. 
4. Set xpinstall.signatures.required to false in Firefox about:config
5. Go to the extensions page and use the load extension from file option to load the xpi.
 
## TODO

#### Can be done with current API:
* More keyboard shortcuts
* Option to automatically close tabs sent to hydrus
* Check API responses that everything is OK, if not, display notification (e.g. in download_url)
* Add more reverse lookup sites (like http://3d.iqdb.org/)
* Add options to hide context menu items
* "Reverse lookup & download" for multiple links/tabs - this will need timing and some UI to show number of jobs in progress/remaining
* Fix button theming on Firefox

####  Needs extended API:
* Multiple right-click menu items to send a link to hydrus with different sets of predefined tags (configurable)
* "Create subscription from this page" button

## License

GPLv3+.