import type { ReactNode } from 'react';
import StorefrontFooter from '@/components/storefront-footer';
import StorefrontHeader from '@/components/storefront-header';

type Props = {
    children: ReactNode;
    searchQuery?: string;
};

export default function StorefrontPageLayout({ children, searchQuery }: Props) {
    return (
        <div className="min-h-screen bg-white text-gray-900">
            <StorefrontHeader searchQuery={searchQuery} />
            <main className="pb-20 md:pb-16">{children}</main>
            <StorefrontFooter />
        </div>
    );
}
