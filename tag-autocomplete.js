/*
Hydrus Companion
This file is part of Hydrus Companion and is licensed under the GNU General
Public License, version 3 or (at your option) any later version.
See LICENSE.txt for the full license text.
*/

// Small, dependency-free tag autocomplete for text inputs that hold a separated
// list of tags ("tag one, series:tag two"). Suggestions are fetched (debounced)
// for the tag currently being typed; the list is keyboard navigable (Up/Down,
// Enter to pick, Esc to close) and clickable. If fetching fails, the list simply
// stays closed.

// The tag being typed: the text after the last separator before the caret.
function hcAutocompleteCurrentToken(value, caret, separator = ',') {
    const text = String(value || '');
    const end = Number.isInteger(caret) ? Math.max(0, Math.min(caret, text.length)) : text.length;
    const start = text.lastIndexOf(separator, end - 1) + 1;
    return { start: start, end: end, text: text.slice(start, end).trim() };
}

// Replace the tag being typed with the picked tag; returns the new value and caret.
function hcAutocompleteReplaceToken(value, caret, tag, separator = ',') {
    const text = String(value || '');
    const token = hcAutocompleteCurrentToken(text, caret, separator);
    let tokenEnd = text.indexOf(separator, token.end);
    if (tokenEnd === -1) tokenEnd = text.length;
    const before = text.slice(0, token.start);
    const prefix = token.start > 0 ? ' ' : '';
    const after = text.slice(tokenEnd);
    const newValue = before.replace(/\s+$/, '') + prefix + tag + after;
    const newCaret = (before.replace(/\s+$/, '') + prefix + tag).length;
    return { value: newValue, caret: newCaret };
}

function hcFormatTagCount(count) {
    return Number.isFinite(count) ? count.toLocaleString('en-US') : '';
}

let hcAutocompleteCounter = 0;

// options: fetchTags(query) -> Promise<[{ value, count }]>, separator (','),
// delay (ms, default 220), minChars (1), maxResults (15).
// Returns a controller with close(), isOpen(), destroy(), and for tests: items(), activeIndex().
function hcAttachTagAutocomplete(input, options) {
    const opts = Object.assign({ separator: ',', delay: 220, minChars: 1, maxResults: 15 }, options);
    const doc = input.ownerDocument;
    const listId = 'hc-ac-list-' + (++hcAutocompleteCounter);

    const wrapper = doc.createElement('span');
    wrapper.className = 'hc-ac-wrapper';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    const list = doc.createElement('ul');
    list.className = 'hc-ac-list';
    list.id = listId;
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    wrapper.appendChild(list);

    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', listId);
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('autocomplete', 'off');

    let items = [];
    let active = -1;
    let timer = null;
    let requestSeq = 0;

    function close() {
        items = [];
        active = -1;
        list.hidden = true;
        list.replaceChildren();
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-activedescendant');
    }

    function setActive(idx) {
        active = idx;
        list.querySelectorAll('li').forEach((li, i) => {
            const on = i === idx;
            li.classList.toggle('hc-ac-active', on);
            li.setAttribute('aria-selected', on ? 'true' : 'false');
            if (on) {
                input.setAttribute('aria-activedescendant', li.id);
                if (typeof li.scrollIntoView === 'function') li.scrollIntoView({ block: 'nearest' });
            }
        });
        if (idx < 0) input.removeAttribute('aria-activedescendant');
    }

    function pick(idx) {
        const tag = items[idx];
        if (!tag) return;
        const caret = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
        const result = hcAutocompleteReplaceToken(input.value, caret, tag.value, opts.separator);
        input.value = result.value;
        try {
            input.setSelectionRange(result.caret, result.caret);
        } catch (e) {
            // some input types do not support selection
        }
        close();
        input.dispatchEvent(new doc.defaultView.Event('change', { bubbles: true }));
        if (typeof opts.onPick === 'function') opts.onPick(tag);
    }

    function render(tags) {
        items = tags.slice(0, opts.maxResults);
        list.replaceChildren();
        if (items.length === 0) {
            close();
            return;
        }
        items.forEach((tag, i) => {
            const li = doc.createElement('li');
            li.id = listId + '-' + i;
            li.setAttribute('role', 'option');
            li.setAttribute('aria-selected', 'false');
            const name = doc.createElement('span');
            name.className = 'hc-ac-tag';
            name.textContent = tag.value;
            const count = doc.createElement('span');
            count.className = 'hc-ac-count';
            count.textContent = hcFormatTagCount(tag.count);
            li.append(name, count);
            // mousedown (not click) so the input does not lose focus first
            li.addEventListener('mousedown', (e) => {
                e.preventDefault();
                pick(i);
            });
            li.addEventListener('mousemove', () => {
                if (active !== i) setActive(i);
            });
            list.appendChild(li);
        });
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        setActive(-1);
    }

    async function lookup() {
        const caret = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
        const token = hcAutocompleteCurrentToken(input.value, caret, opts.separator);
        const seq = ++requestSeq;
        if (token.text.length < opts.minChars) {
            close();
            return;
        }
        let tags = [];
        try {
            tags = (await opts.fetchTags(token.text)) || [];
        } catch (e) {
            tags = [];
        }
        if (seq !== requestSeq || doc.activeElement !== input) return; // stale or user moved on
        render(tags);
    }

    function schedule() {
        clearTimeout(timer);
        timer = setTimeout(lookup, opts.delay);
    }

    function onKeyDown(e) {
        if (list.hidden || items.length === 0) {
            if (e.key === 'ArrowDown' && input.value.trim()) schedule();
            return;
        }
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((active + 1) % items.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive(active <= 0 ? items.length - 1 : active - 1);
        } else if (e.key === 'Enter') {
            if (active >= 0) {
                e.preventDefault();
                pick(active);
            } else {
                close();
            }
        } else if (e.key === 'Escape') {
            e.preventDefault();
            requestSeq++;
            close();
        }
    }

    function onBlur() {
        clearTimeout(timer);
        requestSeq++;
        close();
    }

    input.addEventListener('input', schedule);
    input.addEventListener('keydown', onKeyDown);
    input.addEventListener('blur', onBlur);

    return {
        close: close,
        isOpen: () => !list.hidden,
        items: () => items.slice(),
        activeIndex: () => active,
        destroy() {
            clearTimeout(timer);
            close();
            input.removeEventListener('input', schedule);
            input.removeEventListener('keydown', onKeyDown);
            input.removeEventListener('blur', onBlur);
        }
    };
}
