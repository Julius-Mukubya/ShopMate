import type { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            {...props}
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
        >
            <rect width="100" height="100" rx="18" fill="currentColor" />
            <text
                x="50"
                y="67"
                fontFamily="Arial, sans-serif"
                fontSize="52"
                fontWeight="bold"
                fill="#ffffff"
                textAnchor="middle"
            >
                S
            </text>
        </svg>
    );
}
