import { centreRequest } from '@/components/supplier/centre-api';

export type PushDevice = {
    id: number;
    label: string;
    active: boolean;
    lastSuccessAt: string | null;
    lastFailure: string | null;
    addedAt: string | null;
};

export type PushInfo = {
    configured: boolean;
    publicKey: string | null;
    devices: PushDevice[];
};

/** Why this browser cannot receive background notices, or null when it can. */
export type PushSupport = 'ok' | 'unsupported' | 'ios-needs-install';

export function pushSupport(): PushSupport {
    if (typeof window === 'undefined') {
        return 'unsupported';
    }

    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const installed =
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (
        !('serviceWorker' in navigator) ||
        !('PushManager' in window) ||
        !('Notification' in window)
    ) {
        // iPhone and iPad only offer push to an app added to the Home Screen.
        return ios && !installed ? 'ios-needs-install' : 'unsupported';
    }

    return 'ok';
}

function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
    const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4))
        .replace(/-/g, '+')
        .replace(/_/g, '/');
    const raw = atob(padded);
    const bytes = new Uint8Array(new ArrayBuffer(raw.length));

    for (let i = 0; i < raw.length; i += 1) {
        bytes[i] = raw.charCodeAt(i);
    }

    return bytes;
}

export const fetchPushInfo = () =>
    centreRequest<PushInfo>('/push/subscriptions');

async function registration(): Promise<ServiceWorkerRegistration> {
    return (
        (await navigator.serviceWorker.getRegistration('/')) ??
        (await navigator.serviceWorker.register('/sw.js'))
    );
}

/** This browser's subscription, and whether the SERVER still has it as active. Permission alone is not enough. */
export async function currentDevice(): Promise<{
    permission: NotificationPermission;
    subscribed: boolean;
    endpoint: string | null;
}> {
    const permission = Notification.permission;
    const ready = await navigator.serviceWorker.ready;
    const subscription = await ready.pushManager.getSubscription();

    if (subscription === null) {
        return { permission, subscribed: false, endpoint: null };
    }

    const { active } = await centreRequest<{ active: boolean }>(
        '/push/subscriptions/check',
        'POST',
        { endpoint: subscription.endpoint },
    );

    return { permission, subscribed: active, endpoint: subscription.endpoint };
}

/** A browser whose push service cannot be reached can wait for ever, so give up after a while and say why. */
function withTimeout<T>(
    work: Promise<T>,
    ms: number,
    message: string,
): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(message)), ms);

        work.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            (error: unknown) => {
                clearTimeout(timer);
                reject(error);
            },
        );
    });
}

/** Asks for permission, subscribes this browser and saves it against the signed-in account. */
export async function enablePush(publicKey: string): Promise<void> {
    const permission = await Notification.requestPermission();

    if (permission !== 'granted') {
        throw new Error(
            permission === 'denied'
                ? 'Notifications are blocked for this site in your browser settings.'
                : 'Permission was not given.',
        );
    }

    const worker = await registration();
    await navigator.serviceWorker.ready;
    const existing = await worker.pushManager.getSubscription();
    const subscription =
        existing ??
        (await withTimeout(
            worker.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: keyBytes(publicKey),
            }),
            45000,
            'Your browser is taking too long to reach its notification service. Wait a moment and press the button again.',
        ));
    const json = subscription.toJSON();

    await centreRequest('/push/subscriptions', 'POST', {
        endpoint: json.endpoint,
        keys: json.keys,
        contentEncoding:
            (PushManager as unknown as { supportedContentEncodings?: string[] })
                .supportedContentEncodings?.[0] ?? 'aes128gcm',
    });
}

/** Removes this browser from the account and from the browser itself. */
export async function disablePush(): Promise<void> {
    const ready = await navigator.serviceWorker.ready;
    const subscription = await ready.pushManager.getSubscription();

    if (subscription === null) {
        return;
    }

    await centreRequest('/push/subscriptions', 'DELETE', {
        endpoint: subscription.endpoint,
    });
    await subscription.unsubscribe();
}
