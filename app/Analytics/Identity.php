<?php

namespace App\Analytics;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Who a request belongs to, in the analytics sense: a pseudonymous browser id, a session and where
 * the session came from. First-party cookies only, no fingerprinting, and nothing at all when the
 * browser sends Do Not Track / Global Privacy Control (unless the setting is switched off).
 */
final class Identity
{
    private const ATTR = 'bi.identity';

    private const BOT = '/bot|crawl|spider|slurp|preview|monitor|curl|wget|headless|lighthouse|python|scrapy|facebookexternalhit|whatsapp\/|uptime/i';

    private const SOURCES = [
        'whatsapp' => ['whatsapp.com', 'wa.me', 'api.whatsapp.com'],
        'facebook' => ['facebook.com', 'm.facebook.com', 'l.facebook.com', 'lm.facebook.com', 'fb.com', 'fb.me'],
        'instagram' => ['instagram.com', 'l.instagram.com'],
        'tiktok' => ['tiktok.com', 'vm.tiktok.com'],
        'google' => ['google.com', 'google.co.ug', 'google.co.uk'],
        'search_other' => ['bing.com', 'duckduckgo.com', 'yahoo.com', 'search.yahoo.com', 'ecosia.org', 'yandex.com', 'baidu.com'],
    ];

    /**
     * @return array{visitor: string, session: string, device: string, internal: bool, new_visitor: bool, user: int|null}|null
     */
    public static function of(?Request $request = null): ?array
    {
        $request ??= request();

        // Only what the middleware resolved for this request: queue and console work has no browser.
        return $request->attributes->get(self::ATTR);
    }

    private static function cookie(Request $request, string $name): string
    {
        $value = $request->cookie($name);

        return is_string($value) ? $value : '';
    }

    public static function bot(Request $request): bool
    {
        $agent = (string) $request->userAgent();

        return $agent === '' || preg_match(self::BOT, $agent) === 1;
    }

    public static function device(Request $request): string
    {
        $agent = strtolower((string) $request->userAgent());

        return match (true) {
            preg_match('/ipad|tablet|kindle|silk/', $agent) === 1 || (str_contains($agent, 'android') && ! str_contains($agent, 'mobile')) => 'tablet',
            preg_match('/mobi|iphone|ipod|android|opera mini/', $agent) === 1 => 'mobile',
            default => 'desktop',
        };
    }

    public static function respectsSignals(Request $request): bool
    {
        return (bool) Settings::get('respect_privacy_signals')
            && ($request->header('DNT') === '1' || $request->header('Sec-GPC') === '1');
    }

    /**
     * @return array{visitor: string, session: string, device: string, internal: bool, new_visitor: bool, user: int|null}|null
     */
    public static function resolve(Request $request, bool $mayCreate = true): ?array
    {
        $request->attributes->set(self::ATTR, null);

        if (! Settings::enabled() || self::bot($request) || self::respectsSignals($request)) {
            return null;
        }

        $user = $request->user();
        $internal = $user instanceof User && $user->role !== UserRole::Customer && $user->role !== UserRole::Seller && $user->role !== UserRole::Broker;

        $visitor = self::cookie($request, 'aire_vid');
        $newVisitor = false;

        if (preg_match('/^[a-f0-9]{32}$/', $visitor) !== 1) {
            if (! $mayCreate) {
                return null;
            }

            $visitor = bin2hex(random_bytes(16));
            $newVisitor = true;
            Cookie::queue(cookie('aire_vid', $visitor, 60 * 24 * 390, '/', null, $request->isSecure(), true, false, 'lax'));
        }

        $minutes = Settings::int('session_minutes');
        $session = self::cookie($request, 'aire_sid');
        $device = self::device($request);
        $fresh = false;

        if (preg_match('/^[a-f0-9]{32}$/', $session) !== 1) {
            if (! $mayCreate) {
                return null;
            }

            $session = bin2hex(random_bytes(16));
            $fresh = true;
        }

        Cookie::queue(cookie('aire_sid', $session, $minutes, '/', null, $request->isSecure(), true, false, 'lax'));

        $identity = ['visitor' => $visitor, 'session' => $session, 'device' => $device, 'internal' => $internal, 'new_visitor' => $newVisitor, 'user' => $user?->id];
        $request->attributes->set(self::ATTR, $identity);

        try {
            if ($fresh) {
                self::open($request, $identity);
            } elseif ($user instanceof User) {
                // Once per session and user: remember who the session belongs to.
                Cache::remember("bi:user:{$session}:{$user->id}", now()->addMinutes($minutes), function () use ($session, $user): bool {
                    DB::table('analytics_sessions')->where('session_id', $session)->whereNull('user_id')->update(['user_id' => $user->id]);

                    return true;
                });
            }

            if (! $fresh) {
                Cache::remember("bi:seen:{$session}", now()->addSeconds(60), function () use ($session): bool {
                    DB::table('analytics_sessions')->where('session_id', $session)->update(['last_seen_at' => now()]);

                    return true;
                });
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return $identity;
    }

    /** @param  array{visitor: string, session: string, device: string, internal: bool, new_visitor: bool, user: int|null}  $identity */
    private static function open(Request $request, array $identity): void
    {
        $touch = self::classify($request);

        DB::table('analytics_sessions')->insertOrIgnore([
            'session_id' => $identity['session'],
            'visitor_id' => $identity['visitor'],
            'user_id' => $identity['user'],
            'started_at' => now(),
            'last_seen_at' => now(),
            'source' => $touch['source'],
            'medium' => $touch['medium'],
            'campaign' => $touch['campaign'],
            'content' => $touch['content'],
            'term' => $touch['term'],
            'referrer_host' => $touch['referrer_host'],
            'landing' => self::path($request),
            'device' => $identity['device'],
            'is_new_visitor' => $identity['new_visitor'],
            'is_internal' => $identity['internal'],
        ]);
    }

    /** The path only, never the query string, which may hold tokens or personal details. */
    public static function path(Request $request): string
    {
        return mb_substr('/'.ltrim($request->path(), '/'), 0, 80);
    }

    /**
     * Where this visit came from. Unknown stays unknown: a missing referrer is "direct".
     *
     * @return array<string, string|null>
     */
    public static function classify(Request $request): array
    {
        $clean = fn (mixed $value, int $max = 60): ?string => is_string($value) && trim($value) !== ''
            ? mb_substr(preg_replace('/[^a-z0-9_\-.:+ ]/', '', mb_strtolower(trim($value))) ?? '', 0, $max) ?: null
            : null;

        $host = null;
        $referrer = (string) $request->headers->get('referer', '');

        if ($referrer !== '') {
            $parsed = strtolower((string) parse_url($referrer, PHP_URL_HOST));
            $own = strtolower($request->getHost());

            if ($parsed !== '' && $parsed !== $own && ! str_ends_with($parsed, '.'.$own)) {
                $host = mb_substr(preg_replace('/^www\./', '', $parsed) ?? '', 0, 80);
            }
        }

        $utm = $clean($request->query('utm_source'), 40);
        $ref = $clean($request->query('ref'), 60);

        $base = ['campaign' => $clean($request->query('utm_campaign')), 'content' => $clean($request->query('utm_content')), 'term' => $clean($request->query('utm_term')), 'referrer_host' => $host];

        if ($utm !== null) {
            return ['source' => $utm, 'medium' => $clean($request->query('utm_medium'), 40) ?? 'campaign'] + $base;
        }

        if ($ref !== null) {
            return ['source' => 'trader_referral', 'medium' => 'referral', 'campaign' => $ref] + array_diff_key($base, ['campaign' => 1]);
        }

        if ($host !== null) {
            foreach (self::SOURCES as $source => $hosts) {
                foreach ($hosts as $known) {
                    if ($host === $known || str_ends_with($host, '.'.$known)) {
                        return ['source' => $source, 'medium' => in_array($source, ['google', 'search_other'], true) ? 'organic' : 'social'] + $base;
                    }
                }
            }

            return ['source' => 'other', 'medium' => 'referral'] + $base;
        }

        return ['source' => 'direct', 'medium' => null] + $base;
    }

    /** Human names for the stored source keys. */
    public static function label(string $source): string
    {
        return match ($source) {
            'direct' => 'Direct or unattributed',
            'whatsapp' => 'WhatsApp', 'facebook' => 'Facebook', 'instagram' => 'Instagram', 'tiktok' => 'TikTok', 'google' => 'Google',
            'search_other' => 'Other search engines', 'trader_referral' => 'Trader referral links', 'other' => 'Other websites',
            'email' => 'Email links', 'sms' => 'SMS links', 'unknown' => 'Unknown',
            default => Str::headline($source),
        };
    }
}
