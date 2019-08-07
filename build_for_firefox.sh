#!/bin/bash
#Command line arguments in order: version number, api key, api secret
rm -rf ./hydrus_companion_firefox_build
mkdir ./hydrus_companion_firefox_build
cp -aR *.js *.json *.png *.html *.css ./geocities-theme ./hydrus_companion_firefox_build/
cd ./hydrus_companion_firefox_build
rm manifest.json
mv firefox-manifest.json manifest.json
sed -i 's/\"version\": \"[0-9.]*\"/\"version\": \"'$1'\"/g' manifest.json
web-ext sign --api-key $2 --api-secret $3 --id hydruscompanion@hydruscompanion.hydruscompanion
cd ..
