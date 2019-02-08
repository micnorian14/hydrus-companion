# Hydrus Companion
Browser extension for Hydrus.

## Installation

1. Clone this repo.
2. Open the [Extensions page](chrome://extensions/) in your browser, enable developer mode.
3. Click on the button for loading unpacked extensions (top left), select the hydrus-companion directory to install it.
4. Open up review services in hydrus and make a new API key with URL Processing rights, copy the API key.
4. Open the options page of the extension and set your API key and API URL.
 
Note: developer mode can be turned off after step 3.

To update, just do git pull then go to your browser's Extensions and reload the extension.

## TODO

#### Can be done with current API:
* More keyboard shortcuts
* Option to automatically close tabs sent to hydrus
* Actually implement the "send links from selection to hydrus" right-click menu
* IQDB integration: "look up on iqdb then send result to hydrus" or something like that

####  Needs extended API:
* Multiple right-click menu items to send a link to hydrus with different sets of predefined tags (configurable)
* "Create subscription from this page" button

## License

GPLv3+.