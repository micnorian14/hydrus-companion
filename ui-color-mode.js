/*
Hydrus Companion
This file is part of Hydrus Companion and is licensed under the GNU General
Public License, version 3 or (at your option) any later version.
See LICENSE.txt for the full license text.
*/

// Color mode for the extension pages (popup, options, utilities, help).
//
// Dark is the default; Light is optional (Options > Appearance > Color mode).
// This file is loaded synchronously in <head>, before any content is painted, so
// the right palette is in place immediately: ui-theme.css already defaults to the
// dark palette, and the last used mode is cached in localStorage so a Light user
// does not see a dark flash either. theming.js then confirms the saved setting
// from extension storage once it has loaded.
//
// Setting <meta name="color-scheme"> and the CSS color-scheme property tells
// Chromium (form controls, scrollbars) and extensions such as Dark Reader that
// the page is natively dark, so they leave it alone instead of half-inverting it.

const HC_UI_COLOR_MODES = ['dark', 'light'];
const HC_UI_COLOR_MODE_CACHE_KEY = 'hcUIColorMode';
// Themes that only use the base palette, so they follow the Color mode setting.
const HC_BASE_THEMES = ['default', 'night'];
// Themes that paint their own dark look regardless of the Color mode setting.
const HC_DARK_SELF_STYLED_THEMES = ['l337 h4x0r'];

// Anything other than 'light' (missing, empty, unknown) means the dark default.
function hcNormalizeUiColorMode(mode) {
    return mode === 'light' ? 'light' : 'dark';
}

// The palette to use for a saved color mode and the active theme. The artwork
// themes in themes/ were designed on top of the light base, so they keep it.
function hcEffectiveUiColorMode(mode, theme) {
    if (theme === undefined || theme === null || theme === '' || HC_BASE_THEMES.includes(theme)) {
        return hcNormalizeUiColorMode(mode);
    }
    if (HC_DARK_SELF_STYLED_THEMES.includes(theme)) return 'dark';
    return 'light';
}

function hcLocalStorage() {
    try {
        return globalThis.localStorage || null;
    } catch (e) {
        return null; // storage disabled or unavailable
    }
}

function hcReadCachedUiColorMode(storage) {
    try {
        return hcNormalizeUiColorMode(storage ? storage.getItem(HC_UI_COLOR_MODE_CACHE_KEY) : null);
    } catch (e) {
        return 'dark';
    }
}

// Apply a color mode to a document: data-color-scheme on <html> (which switches the
// CSS variables in ui-theme.css) and the color-scheme meta tag. Optionally caches it.
function hcApplyUiColorMode(mode, doc, storage) {
    const normalized = hcNormalizeUiColorMode(mode);
    const d = doc || document;
    d.documentElement.setAttribute('data-color-scheme', normalized);
    let meta = d.querySelector('meta[name="color-scheme"]');
    if (!meta && d.head) {
        meta = d.createElement('meta');
        meta.setAttribute('name', 'color-scheme');
        d.head.appendChild(meta);
    }
    if (meta) meta.setAttribute('content', normalized);
    if (storage) {
        try {
            storage.setItem(HC_UI_COLOR_MODE_CACHE_KEY, normalized);
        } catch (e) {
            // caching is only an optimization
        }
    }
    return normalized;
}

if (typeof document !== 'undefined' && document.documentElement) {
    hcApplyUiColorMode(hcReadCachedUiColorMode(hcLocalStorage()), document);
}
