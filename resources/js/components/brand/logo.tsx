/**
 * The Aire logo. One reference design, prepared in these forms:
 *  - `full`     the wordmark with the tagline, for roomy places
 *  - `wordmark` the wordmark alone, for navigation bars
 *  - `mark`     the A and its ribbon, for compact places
 * `tone="light"` is the white-lettered version for dark backgrounds.
 */
const SOURCES = {
    full: { src: 'aire-full', ratio: 498 / 230 },
    wordmark: { src: 'aire-wordmark', ratio: 484 / 195 },
    mark: { src: 'aire-mark', ratio: 240 / 195 },
} as const;

export type LogoVariant = keyof typeof SOURCES;

export default function Logo({
    variant = 'wordmark',
    tone = 'default',
    height = 32,
    className,
    loading,
}: {
    variant?: LogoVariant;
    tone?: 'default' | 'light';
    /** Rendered height in pixels; the width follows the logo's proportions. */
    height?: number;
    className?: string;
    loading?: 'lazy' | 'eager';
}) {
    const { src, ratio } = SOURCES[variant];

    return (
        <img
            src={`/images/brand/${src}${tone === 'light' ? '-light' : ''}.png`}
            alt="Aire"
            height={height}
            width={Math.round(height * ratio)}
            loading={loading}
            decoding="async"
            className={className}
            style={{ height, width: 'auto' }}
        />
    );
}
