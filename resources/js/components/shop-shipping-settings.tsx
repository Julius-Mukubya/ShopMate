import { MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ShopShippingSettings() {
    return (
        <Card
            id="shipping-settings"
            aria-labelledby="shipping-heading"
            className="mt-8 max-w-2xl scroll-mt-24 rounded-2xl"
        >
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle>
                        <h2
                            id="shipping-heading"
                            className="flex items-center gap-2 text-lg font-semibold"
                        >
                            <MapPin
                                className="size-5 text-primary"
                                aria-hidden="true"
                            />
                            Shipping location
                        </h2>
                    </CardTitle>
                    <Badge variant="secondary">Coming soon</Badge>
                </div>
                <CardDescription>
                    Keep your shipping location separate from your shop’s
                    general town or district.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
                <Label htmlFor="shipping-location">
                    Where do you ship from?
                </Label>
                <Input
                    id="shipping-location"
                    disabled
                    value=""
                    placeholder="Coming soon"
                    className="min-h-12"
                    aria-describedby="shipping-location-hint shipping-location-unavailable"
                />
                <p
                    id="shipping-location-hint"
                    className="text-sm leading-relaxed text-muted-foreground"
                >
                    Where your products are stored and sent from
                </p>
                <p
                    id="shipping-location-unavailable"
                    className="text-sm leading-relaxed text-muted-foreground"
                >
                    Shipping location settings aren’t available yet.
                </p>
            </CardContent>
        </Card>
    );
}
