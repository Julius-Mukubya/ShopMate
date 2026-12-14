import { Form, Head, router } from '@inertiajs/react';
import { MapPin } from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import LocationPreferences from '@/components/location-preferences';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AccountSidebarLayout from '@/layouts/account-sidebar-layout';

type Address = {
    id: number;
    label: string | null;
    recipientName: string | null;
    phone: string;
    address: string;
    city: string;
    district: string | null;
    isDefault: boolean;
};

const fields = [
    ['label', 'Name for this address (e.g. Home)', false],
    ['recipient_name', 'Who receives it', false],
    ['phone', 'Phone for delivery', true],
    ['address', 'Street, building and landmark', true],
    ['city', 'Town or city', true],
    ['district', 'District', false],
] as const;

const valueOf = (
    address: Address | null,
    field: (typeof fields)[number][0],
) => {
    if (!address) {
        return '';
    }

    return (
        {
            label: address.label,
            recipient_name: address.recipientName,
            phone: address.phone,
            address: address.address,
            city: address.city,
            district: address.district,
        }[field] ?? ''
    );
};

function AddressForm({
    address,
    done,
}: {
    address: Address | null;
    done: () => void;
}) {
    return (
        <Form
            action={
                address
                    ? `/settings/addresses/${address.id}`
                    : '/settings/addresses'
            }
            method={address ? 'patch' : 'post'}
            options={{ preserveScroll: true }}
            onSuccess={done}
            className="space-y-4"
        >
            {({ processing, errors }) => (
                <>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {fields.map(([name, label, required]) => (
                            <div key={name} className="grid gap-1.5">
                                <Label htmlFor={`address-${name}`}>
                                    {label}
                                    {required ? '' : ' (optional)'}
                                </Label>
                                <Input
                                    id={`address-${name}`}
                                    name={name}
                                    required={required}
                                    defaultValue={valueOf(address, name)}
                                />
                                <InputError message={errors[name]} />
                            </div>
                        ))}
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                        <input type="hidden" name="is_default" value="0" />
                        <input
                            type="checkbox"
                            name="is_default"
                            value="1"
                            defaultChecked={address?.isDefault ?? false}
                            className="h-4 w-4"
                        />
                        Use this address by default at checkout
                    </label>
                    <InputError message={errors.address} />
                    <div className="flex gap-2">
                        <Button type="submit" disabled={processing}>
                            Save address
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={done}
                        >
                            Cancel
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}

export default function Addresses({
    addresses,
    max,
}: {
    addresses: Address[];
    max: number;
}) {
    const [editing, setEditing] = useState<number | 'new' | null>(null);

    return (
        <>
            <Head title="Delivery addresses" />
            <AccountSidebarLayout breadcrumbLabel="Addresses">
                <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                    <Heading
                        variant="small"
                        title="Delivery addresses"
                        description={`Save up to ${max} places we can deliver to. Orders keep the address they were sent to, even if you change it here.`}
                    />

                    {addresses.length === 0 && editing === null && (
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            <MapPin aria-hidden="true" className="h-4 w-4" />
                            No saved addresses yet.
                        </p>
                    )}

                    <ul className="divide-y divide-gray-200">
                        {addresses.map((address) => (
                            <li key={address.id} className="py-4">
                                {editing === address.id ? (
                                    <AddressForm
                                        address={address}
                                        done={() => setEditing(null)}
                                    />
                                ) : (
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div className="text-sm">
                                            <p className="font-semibold">
                                                {address.label ?? 'Address'}
                                                {address.isDefault && (
                                                    <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800">
                                                        Default
                                                    </span>
                                                )}
                                            </p>
                                            {address.recipientName && (
                                                <p>{address.recipientName}</p>
                                            )}
                                            <p>{address.address}</p>
                                            <p>
                                                {[
                                                    address.city,
                                                    address.district,
                                                ]
                                                    .filter(Boolean)
                                                    .join(', ')}
                                            </p>
                                            <p className="text-muted-foreground">
                                                {address.phone}
                                            </p>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                onClick={() =>
                                                    setEditing(address.id)
                                                }
                                            >
                                                Edit
                                            </Button>
                                            <Button
                                                variant="destructive"
                                                size="sm"
                                                onClick={() => {
                                                    if (
                                                        window.confirm(
                                                            'Remove this address?',
                                                        )
                                                    ) {
                                                        router.delete(
                                                            `/settings/addresses/${address.id}`,
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        );
                                                    }
                                                }}
                                            >
                                                Remove
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>

                    <LocationPreferences />

                    {editing === 'new' ? (
                        <AddressForm
                            address={null}
                            done={() => setEditing(null)}
                        />
                    ) : (
                        addresses.length < max && (
                            <Button onClick={() => setEditing('new')}>
                                Add an address
                            </Button>
                        )
                    )}
                </div>
            </AccountSidebarLayout>
        </>
    );
}
