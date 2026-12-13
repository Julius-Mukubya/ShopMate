import { Head, Link } from '@inertiajs/react';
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
            <div className="mx-auto max-w-2xl space-y-3 px-4 py-5">
                <Link
                    href={`/requests/${dbRequest.id}`}
                    className="text-sm text-gray-600"
                >
                    ← Back to request
                </Link>
                <h1 className="text-xl font-bold text-gray-900">
                    Edit request
                </h1>
                <p className="text-sm text-gray-600">
                    If you change the title, photos, category, quantity or the
                    meaning of the description, traders who already answered are
                    asked to confirm their offers again.
                </p>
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
