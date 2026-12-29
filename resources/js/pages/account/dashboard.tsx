import { Head, router, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    CircleHelp,
    ClipboardList,
    CreditCard,
    Heart,
    Truck,
} from 'lucide-react';
import ContinueShopping from '@/components/customer/continue-shopping';
import { Metric } from '@/components/supplier/kit';

type Props = {
    stats: {
        total: number;
        needsPayment: number;
        inProgress: number;
        delivered: number;
        openTickets: number;
    };
};

/** The shopper's home: where their orders stand, then the way back to shopping. */
export default function AccountDashboard({ stats }: Props) {
    const { wishlistCount = 0 } = usePage<{ wishlistCount?: number }>().props;
    const open = (href: string) => () => router.visit(href);

    return (
        <>
            <Head title="Dashboard — Aire" />
            <div className="space-y-4 sm:space-y-6">
                <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
                    <Metric
                        icon={ClipboardList}
                        tone="bg-purple-50 text-purple-600"
                        label="Orders"
                        value={stats.total}
                        onClick={open('/orders')}
                    />
                    <Metric
                        icon={CreditCard}
                        tone="bg-amber-50 text-amber-600"
                        label="Needs payment"
                        value={stats.needsPayment}
                        onClick={open('/orders')}
                    />
                    <Metric
                        icon={Truck}
                        tone="bg-sky-50 text-sky-600"
                        label="In progress"
                        value={stats.inProgress}
                        onClick={open('/orders')}
                    />
                    <Metric
                        icon={CheckCircle2}
                        tone="bg-emerald-50 text-emerald-600"
                        label="Delivered"
                        value={stats.delivered}
                        onClick={open('/orders')}
                    />
                    <Metric
                        icon={Heart}
                        tone="bg-rose-50 text-rose-600"
                        label="Wishlist"
                        value={wishlistCount}
                        onClick={open('/wishlist')}
                    />
                    <Metric
                        icon={CircleHelp}
                        tone="bg-brand-light text-brand"
                        label="Open tickets"
                        value={stats.openTickets}
                        onClick={open('/support')}
                    />
                </div>

                <ContinueShopping />
            </div>
        </>
    );
}
