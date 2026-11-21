import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';

export default function NavigationLoader() {
    const [visible, setVisible] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        const clearTimer = () => {
            if (timerRef.current !== null) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
        };

        const removeStart = router.on('start', () => {
            clearTimer();
            timerRef.current = setTimeout(() => {
                setVisible(true);
            }, 150);
        });

        const removeFinish = router.on('finish', () => {
            clearTimer();
            setVisible(false);
        });

        return () => {
            clearTimer();
            removeStart();
            removeFinish();
        };
    }, []);

    if (!visible) {
        return null;
    }

    return (
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed top-4 left-1/2 z-[100] -translate-x-1/2"
        >
            <div className="flex items-center gap-2.5 rounded-full border border-neutral-800 bg-black/90 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-sm">
                <span className="relative flex h-4 w-4 items-center justify-center">
                    <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/25 border-t-white" />
                    <span className="text-[9px] font-bold tracking-tight">
                        S
                    </span>
                </span>
                <span>Loading…</span>
            </div>
        </div>
    );
}
