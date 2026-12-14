// Runs public/sw.js against a fake service worker scope and checks what the push and click handlers do.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ORIGIN = 'https://aire.test';
const source = fs.readFileSync(
    new URL('../../public/sw.js', import.meta.url),
    'utf8',
);

function scope(windows = []) {
    const listeners = {};
    const calls = {
        shown: [],
        opened: [],
        navigated: [],
        focused: [],
        posted: [],
        closed: 0,
    };
    const self = {
        location: { origin: ORIGIN },
        addEventListener: (type, fn) => (listeners[type] = fn),
        skipWaiting: () => Promise.resolve(),
        registration: {
            showNotification: (title, options) => (
                calls.shown.push({ title, options }),
                Promise.resolve()
            ),
        },
        clients: {
            claim: () => Promise.resolve(),
            matchAll: () =>
                Promise.resolve(
                    windows.map((url) => ({
                        url,
                        focus() {
                            calls.focused.push(url);
                            return Promise.resolve(this);
                        },
                        navigate(target) {
                            calls.navigated.push(target);
                            return Promise.resolve(this);
                        },
                        postMessage: (m) => calls.posted.push(m),
                    })),
                ),
            openWindow: (target) => (
                calls.opened.push(target),
                Promise.resolve({})
            ),
        },
    };
    const context = vm.createContext({
        self,
        URL,
        caches: {
            open: () => Promise.resolve({ addAll() {}, put() {} }),
            keys: () => Promise.resolve([]),
            match: () => Promise.resolve(undefined),
            delete: () => Promise.resolve(true),
        },
        fetch: () => Promise.resolve({}),
        console,
        Promise,
    });
    vm.runInContext(source, context);

    return { listeners, calls };
}

const fire = async (handler, extra) => {
    let pending = Promise.resolve();
    await handler({ waitUntil: (p) => (pending = p), ...extra });
    await pending;
};

// 1. A push shows a notification with the server's title, body, tag and local link.
{
    const { listeners, calls } = scope();
    await fire(listeners.push, {
        data: {
            json: () => ({
                title: 'Order shipped',
                body: 'On its way',
                url: '/orders',
                tag: 'n1',
            }),
        },
    });
    assert.equal(calls.shown.length, 1);
    assert.equal(calls.shown[0].title, 'Order shipped');
    assert.equal(calls.shown[0].options.body, 'On its way');
    assert.equal(calls.shown[0].options.tag, 'n1');
    assert.equal(calls.shown[0].options.data.url, '/orders');
}

// 2. A push with no or broken data still shows something rather than failing silently.
{
    const { listeners, calls } = scope();
    await fire(listeners.push, { data: null });
    await fire(listeners.push, {
        data: {
            json: () => {
                throw new Error('bad');
            },
            text: () => 'plain words',
        },
    });
    assert.equal(calls.shown.length, 2);
    assert.equal(calls.shown[0].title, 'Aire');
    assert.equal(calls.shown[1].options.body, 'plain words');
}

const click = async (url, windows = []) => {
    const { listeners, calls } = scope(windows);
    const notification = {
        data: url === undefined ? undefined : { url },
        close: () => calls.closed++,
    };
    await fire(listeners.notificationclick, { notification });
    return calls;
};

// 3. With no window open, a click opens the notice's own page, and closes the notification.
{
    const calls = await click('/support/12?x=1#reply');
    assert.deepEqual(calls.opened, ['/support/12?x=1#reply']);
    assert.equal(calls.closed, 1);
}

// 4. With the app already open, the click focuses it and navigates it, instead of opening a second window.
{
    const calls = await click('/orders', [`${ORIGIN}/products`]);
    assert.deepEqual(calls.focused, [`${ORIGIN}/products`]);
    assert.deepEqual(calls.navigated, ['/orders']);
    assert.deepEqual(calls.opened, []);
}

// 5. A window of another site is never reused.
{
    const calls = await click('/orders', ['https://elsewhere.test/']);
    assert.deepEqual(calls.opened, ['/orders']);
    assert.deepEqual(calls.navigated, []);
}

// 6. Anything that is not a path on this site falls back to the home page.
for (const bad of [
    'https://evil.example/x',
    '//evil.example/x',
    'javascript:alert(1)',
    'data:text/html,hi',
    undefined,
    '',
]) {
    const calls = await click(bad);
    assert.deepEqual(calls.opened, ['/'], `unsafe target ${String(bad)}`);
}

// 7. A full address on this same site is reduced to its path.
{
    const calls = await click(`${ORIGIN}/notifications/history?page=2`);
    assert.deepEqual(calls.opened, ['/notifications/history?page=2']);
}

// 8. When the browser rotates the subscription, every open window is told to register the new one.
{
    const { listeners, calls } = scope([`${ORIGIN}/a`, `${ORIGIN}/b`]);
    await fire(listeners.pushsubscriptionchange, {});
    assert.equal(
        JSON.stringify(calls.posted),
        JSON.stringify([
            { type: 'push-subscription-changed' },
            { type: 'push-subscription-changed' },
        ]),
    );
}

console.log('service worker checks passed');
