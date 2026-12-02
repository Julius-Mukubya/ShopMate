import type { ReactNode } from 'react';
import WorkspaceShell from '@/components/workspace-shell';

/** Existing seller product tools share the workspace navigation. */
export default function SellerShell({
    title,
    active,
    children,
}: {
    title: string;
    active: 'shop' | 'products';
    children: ReactNode;
}) {
    return (
        <WorkspaceShell title={title} active={active}>
            {children}
        </WorkspaceShell>
    );
}
