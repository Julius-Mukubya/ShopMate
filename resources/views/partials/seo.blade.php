@php($seo = app(\App\Seo\Seo::class)->view())
<title>{{ $seo['title'] }}</title>
<meta name="description" content="{{ $seo['description'] }}">
<meta name="robots" content="{{ $seo['robots'] }}">
@if ($seo['canonical'])
<link rel="canonical" href="{{ $seo['canonical'] }}">
@endif
<meta property="og:site_name" content="{{ $seo['brand'] }}">
<meta property="og:locale" content="{{ $seo['locale'] }}">
<meta property="og:type" content="{{ $seo['type'] }}">
<meta property="og:title" content="{{ $seo['title'] }}">
<meta property="og:description" content="{{ $seo['description'] }}">
@if ($seo['canonical'])
<meta property="og:url" content="{{ $seo['canonical'] }}">
@endif
<meta property="og:image" content="{{ $seo['image'] }}">
<meta property="og:image:secure_url" content="{{ $seo['imageSecure'] }}">
@if ($seo['imageType'])
<meta property="og:image:type" content="{{ $seo['imageType'] }}">
@endif
@if ($seo['imageWidth'])
<meta property="og:image:width" content="{{ $seo['imageWidth'] }}">
<meta property="og:image:height" content="{{ $seo['imageHeight'] }}">
@endif
<meta property="og:image:alt" content="{{ $seo['imageAlt'] }}">
@foreach ($seo['og'] as $property => $value)
<meta property="{{ $property }}" content="{{ $value }}">
@endforeach
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{{ $seo['title'] }}">
<meta name="twitter:description" content="{{ $seo['description'] }}">
<meta name="twitter:image" content="{{ $seo['image'] }}">
<meta name="twitter:image:alt" content="{{ $seo['imageAlt'] }}">
@if ($seo['preload'])
<link rel="preload" as="image" href="{{ $seo['preload'] }}" fetchpriority="high">
@endif
@foreach ($seo['graph'] as $node)
<script type="application/ld+json">{!! json_encode($node, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PARTIAL_OUTPUT_ON_ERROR) !!}</script>
@endforeach
