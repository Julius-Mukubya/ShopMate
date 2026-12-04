/**
 * The Aire loading ring: a sky-blue track with a navy-to-sky arc that turns.
 * It keeps turning under reduced motion (a slow pulse would be easy to miss),
 * since it is the only sign that the app is working.
 */
export default function AireSpinner({
    size = 28,
    className = '',
}: {
    size?: number;
    className?: string;
}) {
    return (
        <svg
            viewBox="0 0 36 36"
            width={size}
            height={size}
            role="status"
            aria-label="Loading"
            className={`animate-spin ${className}`}
        >
            <defs>
                <linearGradient id="aire-spin" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#082763" />
                    <stop offset="1" stopColor="#009afa" />
                </linearGradient>
            </defs>
            <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="#009afa"
                strokeOpacity=".2"
                strokeWidth="4"
            />
            <path
                d="M18 4a14 14 0 0 1 14 14"
                fill="none"
                stroke="url(#aire-spin)"
                strokeWidth="4"
                strokeLinecap="round"
            />
        </svg>
    );
}
