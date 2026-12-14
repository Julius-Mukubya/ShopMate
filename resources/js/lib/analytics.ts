/**
 * Aire BI's browser side. It names what happened (a page, a card seen or opened) and the server decides what to keep:
 * only the events and details its catalogue allows are stored. It sends nothing when the browser asks not to be
 * tracked, never reads form fields, and never stops the shop from working: every failure is swallowed.
 */
import { router } from '@inertiajs/react';

type Pending = {
    id: string;
    name: string;
    ago: number;
    at: number;
} & Record<string, string | number | undefined>;

const ENDPOINT = '/a/e';
const MAX_BATCH = 30;

let queue: Pending[] = [];
let timer: number | undefined;
let started = false;
const seen = new Set<string>();
let observer: IntersectionObserver | null = null;

const optedOut = () =>
    typeof navigator === 'undefined' ||
    navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl === true;

const xsrf = () =>
    decodeURIComponent(
        document.cookie
            .split('; ')
            .find((row) => row.startsWith('XSRF-TOKEN='))
            ?.split('=')[1] ?? '',
    );

const uid = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) =>
        b.toString(16).padStart(2, '0'),
    ).join('');

/** The part of the shop a path belongs to; the server only accepts these names. */
export function featureOf(path: string): string | null {
    const p = path.split('?')[0];

    if (p === '/' || p === '') {
        return 'home';
    }

    const rules: [RegExp, string][] = [
        [/^\/products\/\d+/, 'product_page'],
        [/^\/products/, 'catalogue'],
        [/^\/category\//, 'category'],
        [/^\/(shops|suppliers)\/[^/]+/, 'shop_page'],
        [/^\/s\//, 'broker_shop'],
        [/^\/search/, 'search'],
        [/^\/wishlist/, 'wishlist'],
        [/^\/cart/, 'cart'],
        [/^\/checkout/, 'checkout'],
        [/^\/orders/, 'orders'],
        [/^\/requests?/, 'request_a_product'],
        [/^\/messages/, 'messages'],
        [/^\/notifications/, 'notifications'],
        [/^\/(seller|supplier)\//, 'supplier_centre'],
        [/^\/broker\//, 'broker_centre'],
    ];

    return rules.find(([re]) => re.test(p))?.[1] ?? null;
}

function placementOf(el: Element): string {
    const set = el
        .closest('[data-aire-placement]')
        ?.getAttribute('data-aire-placement');

    if (set) {
        return set;
    }

    const f = featureOf(window.location.pathname);

    return (
        (
            {
                home: 'home',
                search: 'search',
                category: 'category',
                product_page: 'product',
                shop_page: 'shop',
                broker_shop: 'shop',
                cart: 'cart',
                wishlist: 'wishlist',
                request_a_product: 'request',
            } as Record<string, string>
        )[f ?? ''] ?? 'other'
    );
}

function push(
    name: string,
    attrs: Record<string, string | number | undefined>,
) {
    queue.push({ id: uid(), name, ago: 0, at: Date.now(), ...attrs });

    if (queue.length >= MAX_BATCH) {
        void flush();
    } else if (timer === undefined) {
        timer = window.setTimeout(() => void flush(), 3000);
    }
}

async function flush() {
    window.clearTimeout(timer);
    timer = undefined;

    if (queue.length === 0) {
        return;
    }

    const batch = queue.splice(0, MAX_BATCH).map(({ at, ...event }) => ({
        ...event,
        ago: Math.min(86400, Math.round((Date.now() - at) / 1000)),
    }));

    try {
        await fetch(ENDPOINT, {
            method: 'POST',
            credentials: 'same-origin',
            keepalive: true,
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-XSRF-TOKEN': xsrf(),
            },
            body: JSON.stringify({ events: batch }),
        });
    } catch {
        // Analytics must never get in the way of the shop.
    }
}

const num = (value: string | null) => {
    const n = Number(value);

    return Number.isInteger(n) && n > 0 ? n : undefined;
};

function watch(root: ParentNode) {
    root.querySelectorAll(
        '[data-aire-product], [data-aire-banner], [data-aire-campaign]',
    ).forEach((el) => {
        if (!(el as HTMLElement).dataset.aireWatched) {
            (el as HTMLElement).dataset.aireWatched = '1';
            observer?.observe(el);
        }
    });
}

function onSeen(entries: IntersectionObserverEntry[]) {
    for (const entry of entries) {
        if (!entry.isIntersecting) {
            continue;
        }

        const el = entry.target as HTMLElement;
        observer?.unobserve(el);

        const product = num(el.getAttribute('data-aire-product'));
        const listing = num(el.getAttribute('data-aire-listing'));
        const banner = num(el.getAttribute('data-aire-banner'));
        const campaign = num(el.getAttribute('data-aire-campaign'));
        const placement = placementOf(el);
        const key = `${window.location.pathname}|${product ?? ''}|${listing ?? ''}|${banner ?? ''}|${campaign ?? ''}|${placement}`;

        // One sighting of a card per page view, however far the visitor scrolls back and forth.
        if (seen.has(key)) {
            continue;
        }

        seen.add(key);

        if (product) {
            push('product_impression', {
                product_id: product,
                listing_id: listing,
                placement,
            });
        } else if (banner) {
            push('banner_impression', { banner_id: banner, placement });
        } else if (campaign) {
            push('campaign_view', {
                campaign_id: campaign,
                placement: 'campaigns',
            });
        }
    }
}

function onClick(event: MouseEvent) {
    const target = event.target;

    if (!(target instanceof Element)) {
        return;
    }

    const el = target.closest(
        '[data-aire-product], [data-aire-banner], [data-aire-campaign]',
    );

    if (!el) {
        return;
    }

    const placement = placementOf(el);
    const product = num(el.getAttribute('data-aire-product'));
    const banner = num(el.getAttribute('data-aire-banner'));
    const campaign = num(el.getAttribute('data-aire-campaign'));

    if (product) {
        // Only the link that opens the product counts, not the heart or the cart button.
        if (target.closest('a[href]')) {
            push('product_click', {
                product_id: product,
                listing_id: num(el.getAttribute('data-aire-listing')),
                placement,
            });
        }
    } else if (banner) {
        push('banner_click', { banner_id: banner, placement });
    } else if (campaign) {
        push('campaign_view', {
            campaign_id: campaign,
            placement: 'campaigns',
        });
    }
}

let lastPath = '';
let lastAt = 0;

function pageView() {
    const path = window.location.pathname;

    // The first page is announced twice (start-up and the router); count it once.
    if (path === lastPath && Date.now() - lastAt < 2000) {
        return;
    }

    lastPath = path;
    lastAt = Date.now();
    seen.clear();

    if (path.startsWith('/admin')) {
        return;
    }

    const feature = featureOf(path);

    if (feature) {
        push('page_view', { feature });
    }

    // Cards render after navigation; look once they have.
    window.setTimeout(() => watch(document), 400);
}

export function startAnalytics() {
    if (started || optedOut() || typeof window === 'undefined') {
        return;
    }

    started = true;

    try {
        if ('IntersectionObserver' in window) {
            observer = new IntersectionObserver(onSeen, { threshold: 0.5 });
            new MutationObserver(() => watch(document)).observe(document.body, {
                childList: true,
                subtree: true,
            });
        }

        document.addEventListener('click', onClick, {
            capture: true,
            passive: true,
        });
        document.addEventListener(
            'visibilitychange',
            () => document.visibilityState === 'hidden' && void flush(),
        );
        window.addEventListener('pagehide', () => void flush());
        router.on('navigate', pageView);
        pageView();
    } catch {
        // Never block the shop.
    }
}
