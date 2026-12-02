import { Info, MapPin, RotateCcw, Truck } from 'lucide-react';
import { useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';

/** Editable preview only: no shipping fields are accepted by the backend yet. */
export default function ShopShippingSettings() {
    const [dispatchAddress, setDispatchAddress] = useState('');
    const [returnAddress, setReturnAddress] = useState('');
    const [sameAddress, setSameAddress] = useState(false);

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
                            <Truck
                                className="size-5 text-primary"
                                aria-hidden="true"
                            />
                            Shipping and returns
                        </h2>
                    </CardTitle>
                    <Badge variant="secondary">Frontend preview</Badge>
                </div>
                <CardDescription className="leading-relaxed">
                    Choose where you deliver and the addresses used for dispatch
                    and customer returns.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <Alert
                    role="status"
                    id="shipping-preview-note"
                    className="border-sky-200 bg-sky-50/50"
                >
                    <Info aria-hidden="true" />
                    <AlertTitle className="line-clamp-none">
                        Try the shipping settings
                    </AlertTitle>
                    <AlertDescription>
                        These details are not saved. You can try the fields
                        below, but saving is not available in this preview.
                        Refreshing clears your entries.
                    </AlertDescription>
                </Alert>

                <fieldset
                    className="min-w-0 space-y-6"
                    aria-describedby="shipping-preview-note"
                >
                    <legend className="sr-only">
                        Shipping settings preview
                    </legend>
                    <div className="space-y-2">
                        <Label htmlFor="shipping-zone">Shipping zone</Label>
                        <Select value="UG">
                            <SelectTrigger
                                id="shipping-zone"
                                className="min-h-12 w-full"
                                aria-describedby="shipping-zone-hint"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="UG">Uganda</SelectItem>
                            </SelectContent>
                        </Select>
                        <p
                            id="shipping-zone-hint"
                            className="text-sm leading-relaxed text-muted-foreground"
                        >
                            Uganda is the only shipping zone available in this
                            preview.
                        </p>
                    </div>

                    <Separator />

                    <div className="space-y-2">
                        <Label
                            htmlFor="dispatch-address"
                            className="flex items-center gap-2"
                        >
                            <MapPin
                                className="size-4 text-primary"
                                aria-hidden="true"
                            />
                            Dispatch address
                        </Label>
                        <p
                            id="dispatch-address-hint"
                            className="text-sm leading-relaxed text-muted-foreground"
                        >
                            Where products will be shipped from. Include the
                            building or street, area and town or district.
                        </p>
                        <Textarea
                            id="dispatch-address"
                            autoComplete="off"
                            rows={4}
                            className="min-h-28 resize-y"
                            placeholder="Building or street, area, town or district"
                            value={dispatchAddress}
                            onChange={(event) =>
                                setDispatchAddress(event.target.value)
                            }
                            aria-describedby="dispatch-address-hint shipping-preview-note"
                        />
                    </div>

                    <Separator />

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label
                                htmlFor="return-address"
                                className="flex items-center gap-2"
                            >
                                <RotateCcw
                                    className="size-4 text-primary"
                                    aria-hidden="true"
                                />
                                Return address
                            </Label>
                            <p
                                id="return-address-hint"
                                className="text-sm leading-relaxed text-muted-foreground"
                            >
                                Where customers should send returned products.
                            </p>
                        </div>
                        <div className="flex min-h-12 items-center gap-3 rounded-lg border bg-muted/30 px-3">
                            <Checkbox
                                id="same-return-address"
                                checked={sameAddress}
                                onCheckedChange={(checked) =>
                                    setSameAddress(checked === true)
                                }
                                className="size-5"
                                aria-controls="return-address"
                            />
                            <Label
                                htmlFor="same-return-address"
                                className="flex min-h-12 flex-1 cursor-pointer items-center py-2 text-sm leading-relaxed"
                            >
                                Use the dispatch address for returns
                            </Label>
                        </div>
                        <Textarea
                            id="return-address"
                            autoComplete="off"
                            rows={4}
                            className="min-h-28 resize-y read-only:bg-muted/40"
                            placeholder="Building or street, area, town or district"
                            value={
                                sameAddress ? dispatchAddress : returnAddress
                            }
                            onChange={(event) =>
                                setReturnAddress(event.target.value)
                            }
                            readOnly={sameAddress}
                            aria-describedby="return-address-hint return-address-source shipping-preview-note"
                        />
                        <p
                            id="return-address-source"
                            className="text-sm leading-relaxed text-muted-foreground"
                            aria-live="polite"
                        >
                            {sameAddress
                                ? 'Uses the dispatch address above. Changes to that address also appear here.'
                                : 'Use a separate return address, or select the option above to use your dispatch address.'}
                        </p>
                    </div>
                </fieldset>

                <Separator />
                <div className="space-y-2">
                    <Button
                        type="button"
                        disabled
                        className="min-h-12 w-full sm:w-auto"
                        aria-describedby="shipping-preview-note"
                    >
                        Save shipping settings
                    </Button>
                    <p className="text-sm text-muted-foreground">
                        Saving is not available in this preview.
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
