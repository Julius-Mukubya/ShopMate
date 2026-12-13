import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import RequestForm from '@/components/marketplace/request-form';
import type { RequestLimits } from '@/components/marketplace/request-form';
import StorefrontPageLayout from '@/components/storefront-page-layout';
import type { Category } from '@/lib/shop';

type Props = {
    categories: Category[];
    limits: RequestLimits;
    dbRequest: {
        id: number;
        title: string;
        category: string;
        subcategory: string;
        description: string;
        quantity: number;
        budgetMin: number;
        budgetMax: number;
        images: { id: number; url: string | null }[];
    };
};

export default function RequestEditPage({
    categories,
    limits,
    dbRequest,
}: Props) {
    return (
        <StorefrontPageLayout>
            <Head title="Edit request — Aire" />
            <div className="mx-auto max-w-xl px-4 pt-3 pb-8">
                <div className="mb-4 flex items-center gap-2">
                    <Link
                        href={`/requests/${dbRequest.id}`}
                        aria-label="Back to request"
                        className="-ml-2 flex size-10 items-center justify-center rounded-full text-gray-800"
                    >
                        <ArrowLeft className="size-5" />
                    </Link>
                    <h1 className="text-lg font-semibold text-gray-900">
                        Edit request
                    </h1>
                </div>
                <RequestForm
                    categories={categories}
                    limits={limits}
                    initial={{
                        id: dbRequest.id,
                        title: dbRequest.title,
                        category: dbRequest.category,
                        subcategory: dbRequest.subcategory,
                        description: dbRequest.description,
                        quantity: dbRequest.quantity,
                        budgetMin: dbRequest.budgetMin,
                        budgetMax: dbRequest.budgetMax,
                        images: dbRequest.images,
                    }}
                />
            </div>
        </StorefrontPageLayout>
    );
}
