import type { ReactNode } from 'react';
import StorefrontFooter from '@/components/storefront-footer';
import StorefrontHeader from '@/components/storefront-header';

type Props = {
    children: ReactNode;
    searchQuery?: string;
    hasMobileActions?: boolean;
};

export default function StorefrontPageLayout({
    children,
    searchQuery,
    hasMobileActions = false,
}: Props) {
    return (
        <div className="min-h-screen bg-white text-gray-900">
            <StorefrontHeader searchQuery={searchQuery} />
            <main className="pb-8">{children}</main>
            <StorefrontFooter hasMobileActions={hasMobileActions} />
        </div>
    );
}
