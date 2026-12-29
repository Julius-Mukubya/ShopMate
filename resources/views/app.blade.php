<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, viewport-fit=cover">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }

            html.dark:has(body:not(.theme-light)) {
                background-color: oklch(0.145 0.028 262);
            }
        </style>

        <link rel="icon" href="/favicon.svg?v=aire2" type="image/svg+xml">
        <link rel="icon" href="/favicon-32.png?v=aire2" type="image/png" sizes="32x32">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=aire2">
        <link rel="manifest" href="/manifest.webmanifest?v=aire2">
        <meta name="theme-color" content="#082763">
        @if (config('app.release'))<meta name="release" content="{{ config('app.release') }}">@endif
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
        <meta name="apple-mobile-web-app-title" content="AIRE">

        @include('partials.seo')

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head />
    </head>
    {{-- The shop is designed light. Only the Settings pages and the shopper's own centre follow
         dark mode. Kept in step on visits by resources/js/app.tsx. --}}
    @php
        $component = (string) ($page['component'] ?? '');
        $darkAllowed = str_starts_with($component, 'settings/')
            || (($page['props']['workspace'] ?? null) === 'customer' && preg_match('#^(account|orders|wishlist|messages|support|announcements|notifications|reports)/#', $component) === 1);
    @endphp
    <body @class(['font-sans antialiased', 'theme-light' => ! $darkAllowed])>
        <x-inertia::app />
        @if ($seoFallback = app(\App\Seo\Seo::class)->view()['fallback'])
            <noscript>
                <main>{!! $seoFallback !!}</main>
            </noscript>
        @endif
        <script>
            if ('serviceWorker' in navigator) {
                window.addEventListener('load', function () {
                    navigator.serviceWorker.register('/sw.js').catch(function () {});
                });
            }
        </script>
    </body>
</html>
