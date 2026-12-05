import { AuthHeading } from '@/components/auth/aire-form';
import AireAuthShell from '@/components/auth/aire-auth-shell';
import type { AuthLayoutProps } from '@/types';

/**
 * Forgot password, reset password, two-step codes and the like: the same
 * white page, logo and blue wave as sign in, with the page's own form.
 */
export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <AireAuthShell>
            {title && <AuthHeading title={title} description={description} />}
            <div className="mt-6">{children}</div>
        </AireAuthShell>
    );
}
