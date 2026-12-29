import { Moon, Sun } from 'lucide-react';
import { useAppearance } from '@/hooks/use-appearance';

/** The shopper's light / dark choice, in the sidebar. It replaces a separate Appearance page. */
export default function ThemeSwitch({ rail }: { rail: boolean }) {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const dark = resolvedAppearance === 'dark';
    const Icon = dark ? Moon : Sun;

    return (
        <button
            type="button"
            role="switch"
            aria-checked={dark}
            aria-label="Dark mode"
            onClick={() => updateAppearance(dark ? 'light' : 'dark')}
            className={`flex min-h-10 w-full items-center gap-3 rounded-lg text-sm font-medium text-blue-100/80 hover:bg-white/8 hover:text-white ${rail ? 'justify-center' : 'px-3'}`}
        >
            <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
            <span className={rail ? 'sr-only' : 'flex-1 text-left'}>
                Dark mode
            </span>
            {!rail && (
                <span
                    aria-hidden="true"
                    className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${dark ? 'bg-sky-400' : 'bg-white/25'}`}
                >
                    <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${dark ? 'left-[1.1rem]' : 'left-0.5'}`}
                    />
                </span>
            )}
        </button>
    );
}
