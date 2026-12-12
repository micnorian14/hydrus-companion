// Lightweight in-memory stand-in for the chrome.* extension APIs used by
// Hydrus Companion. Callback-style calls answer asynchronously (like Chromium);
// calls without a callback return promises (MV3 style). Every call is recorded
// in mock.calls. Unknown APIs resolve to recorded no-ops so a test only fails
// on what it actually asserts.

function createEvent(name, calls) {
    const listeners = [];
    return {
        listeners,
        addListener(fn) {
            calls.push([name + '.addListener']);
            listeners.push(fn);
        },
        removeListener(fn) {
            const i = listeners.indexOf(fn);
            if (i !== -1) listeners.splice(i, 1);
        },
        hasListener(fn) {
            return listeners.includes(fn);
        },
        dispatch(...args) {
            return listeners.map(fn => fn(...args));
        },
    };
}

function respond(cb, value) {
    if (typeof cb === 'function') {
        setTimeout(() => cb(value), 0);
        return undefined;
    }
    return Promise.resolve(value);
}

function createStorageArea(name, data, calls) {
    const pick = (keys) => {
        if (keys === null || keys === undefined) return { ...data };
        if (typeof keys === 'string') return keys in data ? { [keys]: data[keys] } : {};
        if (Array.isArray(keys)) return Object.fromEntries(keys.filter(k => k in data).map(k => [k, data[k]]));
        const result = { ...keys };
        for (const k of Object.keys(keys)) if (k in data) result[k] = data[k];
        return result;
    };
    return {
        data,
        get(keys, cb) {
            calls.push(['storage.' + name + '.get', keys]);
            return respond(cb, pick(keys));
        },
        set(items, cb) {
            calls.push(['storage.' + name + '.set', items]);
            Object.assign(data, items);
            return respond(cb, undefined);
        },
        remove(keys, cb) {
            calls.push(['storage.' + name + '.remove', keys]);
            for (const k of [].concat(keys)) delete data[k];
            return respond(cb, undefined);
        },
        clear(cb) {
            for (const k of Object.keys(data)) delete data[k];
            return respond(cb, undefined);
        },
    };
}

// Proxy fallback: chrome.someNamespace.someMethod(...) that the mock does not
// model explicitly is recorded and answered with undefined.
function withFallback(target, path, calls) {
    return new Proxy(target, {
        get(obj, prop) {
            if (prop in obj || typeof prop === 'symbol') return obj[prop];
            const fullName = path ? path + '.' + prop : prop;
            const fn = (...args) => {
                calls.push([fullName, ...args]);
                const cb = args.findLast(a => typeof a === 'function');
                return respond(cb, undefined);
            };
            obj[prop] = withFallback(fn, fullName, calls);
            return obj[prop];
        },
    });
}

export function createChromeMock({ sync = {}, local = {}, tabs = [] } = {}) {
    const calls = [];
    const ev = (name) => createEvent(name, calls);
    const chrome = {
        runtime: {
            id: 'hydrus-companion-test',
            lastError: undefined,
            getManifest: () => ({ name: 'Hydrus Companion', version: '3.2', manifest_version: 3 }),
            getURL: (p) => 'chrome-extension://hydrus-companion-test/' + String(p).replace(/^\//, ''),
            getContexts: async () => [],
            sendMessage(...args) {
                calls.push(['runtime.sendMessage', ...args]);
                const cb = args.findLast(a => typeof a === 'function');
                return respond(cb, undefined);
            },
            onMessage: ev('runtime.onMessage'),
            onInstalled: ev('runtime.onInstalled'),
            onStartup: ev('runtime.onStartup'),
        },
        contextMenus: {
            create(props, cb) {
                calls.push(['contextMenus.create', props]);
                if (typeof cb === 'function') setTimeout(cb, 0);
                return props && props.id;
            },
            removeAll(cb) {
                calls.push(['contextMenus.removeAll']);
                return respond(cb, undefined);
            },
            onClicked: ev('contextMenus.onClicked'),
        },
        tabs: {
            query(queryInfo, cb) {
                calls.push(['tabs.query', queryInfo]);
                return respond(cb, tabs.slice());
            },
            get(tabId, cb) {
                calls.push(['tabs.get', tabId]);
                return respond(cb, tabs.find(t => t.id === tabId));
            },
            create(props, cb) {
                calls.push(['tabs.create', props]);
                return respond(cb, { id: 1000 + calls.length, ...props });
            },
            update(tabId, props, cb) {
                calls.push(['tabs.update', tabId, props]);
                return respond(cb, { id: tabId, ...props });
            },
            sendMessage(tabId, message, ...rest) {
                calls.push(['tabs.sendMessage', tabId, message]);
                const cb = rest.findLast(a => typeof a === 'function');
                return respond(cb, undefined);
            },
            onActivated: ev('tabs.onActivated'),
            onCreated: ev('tabs.onCreated'),
            onUpdated: ev('tabs.onUpdated'),
            onRemoved: ev('tabs.onRemoved'),
        },
        commands: { onCommand: ev('commands.onCommand') },
        alarms: {
            get(name, cb) {
                calls.push(['alarms.get', name]);
                return respond(cb, undefined);
            },
            create(name, info) {
                calls.push(['alarms.create', name, info]);
                return Promise.resolve();
            },
            onAlarm: ev('alarms.onAlarm'),
        },
        storage: {
            local: createStorageArea('local', { ...local }, calls),
            sync: createStorageArea('sync', { ...sync }, calls),
            session: createStorageArea('session', {}, calls),
        },
        offscreen: {
            createDocument: async (opts) => {
                calls.push(['offscreen.createDocument', opts]);
            },
        },
    };
    const mock = withFallback(chrome, '', calls);
    Object.defineProperty(chrome, 'calls', { value: calls, enumerable: false });
    return mock;
}

// Collect uncaught exceptions / unhandled rejections while a test runs.
export function trackProcessErrors() {
    const errors = [];
    const onError = (err) => errors.push(err);
    process.on('uncaughtException', onError);
    process.on('unhandledRejection', onError);
    return {
        errors,
        stop() {
            process.off('uncaughtException', onError);
            process.off('unhandledRejection', onError);
        },
    };
}

export const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));
