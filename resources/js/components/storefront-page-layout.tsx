import type { ReactNode } from 'react';
import FlowHeader from '@/components/flow-header';
import StorefrontFooter from '@/components/storefront-footer';
import StorefrontHeader from '@/components/storefront-header';

type Props = {
    children: ReactNode;
    searchQuery?: string;
    hasMobileActions?: boolean;
    /** A buying step: a small title bar replaces the full marketplace header. */
    flow?: { title: string; backHref: string };
};

export default function StorefrontPageLayout({
    children,
    searchQuery,
    hasMobileActions = false,
    flow,
}: Props) {
    return (
        <div className="min-h-screen bg-white text-gray-900">
            {flow ? (
                <FlowHeader title={flow.title} backHref={flow.backHref} />
            ) : (
                <StorefrontHeader searchQuery={searchQuery} />
            )}
            <main className="pb-8">{children}</main>
            {/* A buying step stays focused: no marketing footer or tab bar under the pay button. */}
            {!flow && <StorefrontFooter hasMobileActions={hasMobileActions} />}
        </div>
    );
}
