import AuthShell from '@/components/auth/auth-shell';
import type { AuthLayoutProps } from '@/types';

/**
 * Forgot password, reset password, two-step codes and the like: the same
 * blue side panel and warm background as sign in, with the page's own form.
 */
export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <AuthShell>
            <h1 className="text-[26px] leading-tight font-bold tracking-tight">
                {title}
            </h1>
            {description && (
                <p className="mt-1 text-[15px] text-muted-ink">{description}</p>
            )}
            <div className="mt-6">{children}</div>
        </AuthShell>
    );
}
