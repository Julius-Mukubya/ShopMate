import { useForm, usePage } from '@inertiajs/react';
import { Flag } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

const reasons: [string, string][] = [
    ['counterfeit', 'Fake or counterfeit'],
    ['prohibited', 'Prohibited item'],
    ['misleading', 'Misleading information'],
    ['offensive', 'Offensive content'],
    ['fraud', 'Scam or fraud'],
    ['other', 'Something else'],
];

/** Lets a signed-in person tell staff about a product, review, shop or account. */
export default function ReportButton({
    type,
    id,
    label = 'Report',
}: {
    type: 'product' | 'review' | 'shop' | 'user' | 'request';
    id: number;
    label?: string;
}) {
    const { auth } = usePage<{ auth?: { user?: unknown } }>().props;
    const [open, setOpen] = useState(false);
    const form = useForm({
        subject_type: type,
        subject_id: id,
        reason: 'counterfeit',
        details: '',
    });

    if (!auth?.user) {
        return null;
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 hover:underline"
            >
                <Flag aria-hidden="true" className="h-4 w-4" />
                {label}
            </button>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="rounded-2xl bg-white">
                    <DialogHeader>
                        <DialogTitle>Report a problem</DialogTitle>
                        <DialogDescription>
                            Our team reviews every report. The other person is
                            not told who reported.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post('/reports', {
                                preserveScroll: true,
                                onSuccess: () => {
                                    form.reset('details');
                                    setOpen(false);
                                },
                            });
                        }}
                        className="space-y-3"
                    >
                        <label className="block text-sm font-medium">
                            What is wrong
                            <select
                                value={form.data.reason}
                                onChange={(event) =>
                                    form.setData('reason', event.target.value)
                                }
                                className="mt-1 h-11 w-full rounded-md border border-input px-3 text-sm"
                            >
                                {reasons.map(([value, text]) => (
                                    <option key={value} value={value}>
                                        {text}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block text-sm font-medium">
                            Details (optional)
                            <textarea
                                value={form.data.details}
                                onChange={(event) =>
                                    form.setData('details', event.target.value)
                                }
                                rows={3}
                                maxLength={2000}
                                className="mt-1 w-full rounded-md border border-input px-3 py-2 text-sm"
                            />
                        </label>
                        <InputError
                            message={
                                form.errors.reason ??
                                form.errors.subject_id ??
                                form.errors.details
                            }
                        />
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="h-11 w-full"
                        >
                            Send report
                        </Button>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
