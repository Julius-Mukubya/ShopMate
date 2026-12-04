/** Read the existing Inertia page response without navigating or changing its API. */
export async function readStorefrontPage<T>(
    url: string,
    version: string | null,
    signal?: AbortSignal,
): Promise<T> {
    const headers: Record<string, string> = {
        'X-Inertia': 'true',
        'X-Requested-With': 'XMLHttpRequest',
        Accept: 'application/json',
    };
    if (version) headers['X-Inertia-Version'] = version;
    const response = await fetch(url, {
        headers,
        credentials: 'same-origin',
        signal,
    });
    if (
        !response.ok ||
        !response.headers.get('content-type')?.includes('application/json')
    )
        throw new Error('Unable to load this page. Please try again.');
    const data = (await response.json()) as { props: T };
    return data.props;
}
