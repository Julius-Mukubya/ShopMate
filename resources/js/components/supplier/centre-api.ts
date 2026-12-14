import { useCallback, useEffect, useState } from 'react';

/** The signed-in session's CSRF token, as the browser stores it. */
function xsrf(): string {
    return decodeURIComponent(
        document.cookie
            .split('; ')
            .find((row) => row.startsWith('XSRF-TOKEN='))
            ?.split('=')[1] ?? '',
    );
}

export class CentreError extends Error {
    constructor(
        message: string,
        readonly errors: Record<string, string[]> = {},
    ) {
        super(message);
    }
}

/** Sends JSON to the Supplier Centre and returns what comes back. */
export async function centreRequest<T>(
    path: string,
    method: 'GET' | 'POST' | 'DELETE' = 'GET',
    body?: unknown,
): Promise<T> {
    const init: RequestInit = { method, credentials: 'same-origin' };

    if (body === undefined) {
        init.headers = { Accept: 'application/json' };
    } else {
        init.headers = {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': xsrf(),
        };
        init.body = JSON.stringify(body);
    }

    const response = await fetch(path, init);

    const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string[]>;
    };

    if (!response.ok) {
        throw new CentreError(
            data.errors
                ? Object.values(data.errors).flat()[0]
                : (data.message ?? 'Something went wrong. Please try again.'),
            data.errors,
        );
    }

    return data as T;
}

/** Loads one Supplier Centre page of data, and lets the page reload it. */
export function useCentre<T>(path: string) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setData(await centreRequest<T>(path));
            setError(null);
        } catch (caught) {
            setError(
                caught instanceof Error
                    ? caught.message
                    : 'This page could not be loaded.',
            );
        }
    }, [path]);

    useEffect(() => {
        // The first load happens after mount, so the server and browser agree.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
    }, [load]);

    return { data, error, reload: load, replace: setData };
}

/** Sends a file (with other fields) to the Supplier Centre and returns what comes back. */
export async function centreUpload<T>(
    path: string,
    body: FormData,
): Promise<T> {
    const response = await fetch(path, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'X-XSRF-TOKEN': xsrf() },
        body,
    });

    const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string[]>;
    };

    if (!response.ok) {
        throw new CentreError(
            data.errors
                ? Object.values(data.errors).flat()[0]
                : (data.message ?? 'The file could not be sent.'),
            data.errors,
        );
    }

    return data as T;
}
