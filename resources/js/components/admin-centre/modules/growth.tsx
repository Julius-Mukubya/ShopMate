import { ArrowDown, ArrowUp, Eye, EyeOff, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ModuleProps } from '@/components/admin-centre/centre';
import {
    ActionButton,
    axisMoney,
    Block,
    CardLine,
    count,
    DataTable,
    day,
    Facts,
    Figure,
    Grid,
    money,
    PageIntro,
    Pill,
    RangePicker,
    RecordHeader,
    Ref,
    SampleNotice,
    short,
    Status,
    Tabs,
    Timeline,
    Trend,
    useCentre,
    when,
} from '@/components/admin-centre/kit';
import type { SectionId } from '@/components/admin-centre/nav';
import { ProductThumb } from '@/components/admin-centre/modules/shared';
import { AreaChart, RankBars, StackedBars } from '@/components/supplier/charts';
import { SalesChart } from '@/components/workspace/ui';
import {
    categoryNames,
    nameOfShop,
    nameOfUser,
    productById,
    sampleProducts,
    sampleShops,
} from '@/data/admin/base';
import { nameOfAdmin, sampleOrders } from '@/data/admin/commerce';
import {
    banners,
    campaigns,
    homeSections,
    moderationCases,
    promoCodes,
    rankingFactors,
    reviews,
    riskSignals,
    searchTerms,
} from '@/data/admin/platform';
import type { Campaign, ModerationCase, Review } from '@/data/admin/platform';
import {
    change,
    compare,
    geography,
    growth,
    ranges,
    series,
    totals,
} from '@/data/admin/stats';
import type { Range } from '@/data/admin/stats';

/* -------------------------------------------------------------- analytics */

type AnalyticsTab =
    | 'sales'
    | 'people'
    | 'products'
    | 'places'
    | 'search'
    | 'operations';

export function Analytics({ live }: ModuleProps) {
    const [range, setRange] = useState<Range>('30d');
    const [tab, setTab] = useState<AnalyticsTab>('sales');
    const points = useMemo(() => series(range), [range]);
    const { now, before } = useMemo(() => compare(range), [range]);
    const since = ranges.find((item) => item.id === range)!.label.toLowerCase();
    const places = useMemo(() => geography(), []);

    return (
        <div className="space-y-5">
            <PageIntro
                title="Analytics"
                description="How the marketplace is doing, compared with the period before."
                tag="mixed"
                actions={
                    <RangePicker
                        value={range}
                        onChange={setRange}
                        options={ranges}
                    />
                }
            />
            {live.salesTrend.length > 0 && (
                <Block title="Real paid sales" tag="live">
                    <SalesChart
                        trend={live.salesTrend}
                        title="Real paid sales"
                    />
                </Block>
            )}
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                <Figure
                    label="Sales value"
                    value={short(now.gmv)}
                    note={
                        <Trend
                            value={change(now.gmv, before.gmv)}
                            since={since}
                        />
                    }
                />
                <Figure
                    label="Orders"
                    value={count(now.orders)}
                    note={
                        <Trend
                            value={change(now.orders, before.orders)}
                            since={since}
                        />
                    }
                />
                <Figure
                    label="Average order"
                    value={short(now.aov)}
                    note={
                        <Trend
                            value={change(now.aov, before.aov)}
                            since={since}
                        />
                    }
                />
                <Figure
                    label="Buying customers"
                    value={count(now.customers)}
                    note={
                        <Trend
                            value={change(now.customers, before.customers)}
                            since={since}
                        />
                    }
                />
                <Figure
                    label="Through brokers"
                    value={`${now.gmv ? Math.round((now.broker / now.gmv) * 100) : 0}%`}
                    note="Share of sales value"
                />
                <Figure
                    label="Delivered"
                    value={`${now.orders ? Math.round((now.delivered / now.orders) * 100) : 0}%`}
                    note={`${now.cancelled} cancelled · ${now.disputed} disputed`}
                />
            </Grid>
            <Tabs
                label="Analytics"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'sales', label: 'Sales' },
                    { id: 'people', label: 'Participants' },
                    { id: 'products', label: 'Products and shops' },
                    { id: 'places', label: 'Regions' },
                    { id: 'search', label: 'Search' },
                    { id: 'operations', label: 'Operations' },
                ]}
            />
            {tab === 'sales' && (
                <div className="grid gap-5 xl:grid-cols-2">
                    <Block title="Sales value" tag="sample">
                        <AreaChart
                            title="Sales value"
                            data={points.map((p) => ({
                                label: p.label,
                                value: p.gmv,
                            }))}
                            format={money}
                            axisFormat={axisMoney}
                        />
                    </Block>
                    <Block title="Platform revenue" tag="sample">
                        <AreaChart
                            title="Platform revenue"
                            color="#0b1f4d"
                            data={points.map((p) => ({
                                label: p.label,
                                value: p.revenue,
                            }))}
                            format={money}
                            axisFormat={axisMoney}
                        />
                    </Block>
                    <Block title="Direct and broker sales" tag="sample">
                        <StackedBars
                            title="Direct and broker sales"
                            data={points.map((p) => ({
                                label: p.label,
                                a: p.direct,
                                b: p.broker,
                            }))}
                            aLabel="Direct"
                            bLabel="Through brokers"
                            format={money}
                            axisFormat={axisMoney}
                        />
                    </Block>
                    <Block title="Orders" tag="sample">
                        <AreaChart
                            title="Orders"
                            color="#0ea5e9"
                            data={points.map((p) => ({
                                label: p.label,
                                value: p.orders,
                            }))}
                            format={(v) => `${count(v)} orders`}
                            axisFormat={(v) => count(v)}
                        />
                    </Block>
                </div>
            )}
            {tab === 'people' && (
                <div className="grid gap-5 xl:grid-cols-2">
                    <Block title="New accounts" tag="sample">
                        <AreaChart
                            title="New accounts"
                            data={points.map((p) => ({
                                label: p.label,
                                value: p.signups,
                            }))}
                            format={(v) => `${count(v)} sign-ups`}
                            axisFormat={(v) => count(v)}
                        />
                    </Block>
                    <Block title="Suppliers and brokers joining" tag="sample">
                        <StackedBars
                            title="Suppliers and brokers joining"
                            data={growth()}
                            aLabel="Suppliers"
                            bLabel="Brokers"
                            format={(v) => count(v)}
                            axisFormat={(v) => count(v)}
                        />
                    </Block>
                </div>
            )}
            {tab === 'products' && <TopSellers />}
            {tab === 'places' && (
                <div className="grid gap-5 xl:grid-cols-2">
                    <Block title="Sales by region, last 30 days" tag="sample">
                        <RankBars
                            rows={places.byRegion.map((row) => ({
                                label: row.region,
                                value: row.gmv,
                                note: `${row.orders} orders`,
                            }))}
                            format={short}
                        />
                    </Block>
                    <Block title="Top towns" tag="sample">
                        <DataTable
                            rows={places.byTown.filter((row) => row.orders > 0)}
                            rowKey={(row) => row.town.name}
                            pageSize={8}
                            columns={[
                                {
                                    id: 'town',
                                    header: 'Town',
                                    cell: (row) => row.town.name,
                                },
                                {
                                    id: 'region',
                                    header: 'Region',
                                    cell: (row) => row.town.region,
                                    wide: true,
                                },
                                {
                                    id: 'orders',
                                    header: 'Orders',
                                    cell: (row) => row.orders,
                                    sort: (row) => row.orders,
                                },
                                {
                                    id: 'gmv',
                                    header: 'Sales',
                                    cell: (row) => short(row.gmv),
                                    sort: (row) => row.gmv,
                                },
                                {
                                    id: 'growth',
                                    header: 'Change',
                                    cell: (row) =>
                                        `${row.growth > 0 ? '+' : ''}${row.growth}%`,
                                    sort: (row) => row.growth,
                                },
                            ]}
                            mobile={(row) => (
                                <CardLine
                                    title={row.town.name}
                                    meta={`${row.orders} orders · ${row.town.region}`}
                                    right={short(row.gmv)}
                                />
                            )}
                        />
                    </Block>
                </div>
            )}
            {tab === 'search' && <SearchInsights />}
            {tab === 'operations' && (
                <div className="grid gap-5 xl:grid-cols-2">
                    <Block title="Completed and failed orders" tag="sample">
                        <StackedBars
                            title="Completed and failed orders"
                            data={points.map((p) => ({
                                label: p.label,
                                a: p.completed,
                                b: p.failed,
                            }))}
                            aLabel="Delivered"
                            bLabel="Cancelled or failed"
                            bColor="#f59e0b"
                            format={(v) => count(v)}
                            axisFormat={(v) => count(v)}
                        />
                    </Block>
                    <Block title="Problems in this period" tag="sample">
                        <Facts
                            columns="sm:grid-cols-2"
                            items={[
                                [
                                    'Overdue deliveries',
                                    sampleOrders.filter((o) => o.overdue)
                                        .length,
                                ],
                                ['Cancelled', now.cancelled],
                                ['Refunded orders', now.refunded],
                                ['Disputed', now.disputed],
                            ]}
                        />
                    </Block>
                </div>
            )}
        </div>
    );
}

function TopSellers() {
    const paid = sampleOrders.filter((order) => order.payment === 'paid');
    const byProduct = sampleProducts
        .map((product) => ({
            product,
            value: paid
                .filter((order) =>
                    order.items.some((item) => item.productId === product.id),
                )
                .reduce((sum, order) => sum + order.goods + order.markup, 0),
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8);
    const byShop = sampleShops
        .map((shop) => ({
            shop,
            value: totals(paid.filter((order) => order.shopId === shop.id)).gmv,
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8);
    const byCategory = Object.entries(
        paid.reduce<Record<string, number>>((sums, order) => {
            const category =
                productById(order.items[0].productId)?.category ?? 'other';
            sums[category] = (sums[category] ?? 0) + order.goods + order.markup;

            return sums;
        }, {}),
    ).sort((a, b) => b[1] - a[1]);

    return (
        <div className="grid gap-5 xl:grid-cols-3">
            <Block title="Best-selling products" tag="sample">
                <ul className="divide-y divide-line text-sm">
                    {byProduct.map(({ product, value }) => (
                        <li
                            key={product.id}
                            className="flex items-center gap-2.5 py-2"
                        >
                            <ProductThumb product={product} size="h-9 w-9" />
                            <Ref
                                to="products"
                                id={product.id}
                                className="min-w-0 flex-1 truncate"
                            >
                                {product.name}
                            </Ref>
                            <span className="font-semibold">
                                {short(value)}
                            </span>
                        </li>
                    ))}
                </ul>
            </Block>
            <Block title="Top shops" tag="sample">
                <RankBars
                    rows={byShop.map(({ shop, value }) => ({
                        label: shop.name,
                        value,
                    }))}
                    format={short}
                />
            </Block>
            <Block title="Sales by category" tag="sample">
                <RankBars
                    rows={byCategory.map(([id, value]) => ({
                        label: categoryNames[id] ?? id,
                        value,
                    }))}
                    format={short}
                />
            </Block>
        </div>
    );
}

function SearchInsights() {
    return (
        <div className="grid gap-5 xl:grid-cols-2">
            <Block title="Top searches" tag="sample">
                <RankBars
                    rows={searchTerms.map((row) => ({
                        label: row.term,
                        value: row.searches,
                        note: `${row.results} results`,
                    }))}
                    format={(v) => `${count(v)} searches`}
                />
            </Block>
            <Block title="Searches with no results" tag="sample">
                <p className="mb-3 text-sm text-muted-ink">
                    Things buyers want that nobody sells yet. Useful for
                    inviting suppliers.
                </p>
                <ul className="divide-y divide-line text-sm">
                    {searchTerms
                        .filter((row) => row.results === 0)
                        .map((row) => (
                            <li
                                key={row.term}
                                className="flex justify-between py-2"
                            >
                                <span className="font-medium">{row.term}</span>
                                <span>{count(row.searches)} searches</span>
                            </li>
                        ))}
                </ul>
            </Block>
        </div>
    );
}

/* -------------------------------------------------------------- campaigns */

export function Campaigns({ record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'campaigns' | 'codes'>('campaigns');
    const campaign = record
        ? campaigns.find((row) => row.id === record)
        : undefined;

    if (campaign) {
        return <CampaignDetail campaign={campaign} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Campaigns and promotions"
                description="Marketplace campaigns, seasonal collections, sponsored listings and promo codes. Each shows who pays for the discount."
                tag="sample"
                actions={
                    <ActionButton
                        label="New campaign"
                        variant="primary"
                        needsReason={false}
                    />
                }
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-4">
                <Figure
                    label="Running"
                    value={
                        campaigns.filter((row) => row.status === 'running')
                            .length
                    }
                    tone="good"
                />
                <Figure
                    label="Scheduled"
                    value={
                        campaigns.filter((row) => row.status === 'scheduled')
                            .length
                    }
                />
                <Figure
                    label="Drafts"
                    value={
                        campaigns.filter((row) => row.status === 'draft').length
                    }
                />
                <Figure
                    label="Orders from campaigns"
                    value={campaigns.reduce((sum, row) => sum + row.orders, 0)}
                />
            </Grid>
            <Tabs
                label="Campaigns"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'campaigns',
                        label: 'Campaigns',
                        count: campaigns.length,
                    },
                    {
                        id: 'codes',
                        label: 'Promo codes',
                        count: promoCodes.length,
                    },
                ]}
            />
            {tab === 'campaigns' ? (
                <DataTable
                    rows={campaigns}
                    rowKey={(row) => row.id}
                    onOpen={(row) => go('campaigns', row.id)}
                    search={(row) => `${row.id} ${row.name}`}
                    searchLabel="Campaign or CMP-…"
                    exportName="campaigns-sample"
                    filters={[
                        {
                            id: 'status',
                            label: 'Status',
                            options: [
                                'draft',
                                'scheduled',
                                'running',
                                'paused',
                                'ended',
                            ].map((value) => ({ value, label: value })),
                            test: (row, value) => row.status === value,
                        },
                        {
                            id: 'kind',
                            label: 'Type',
                            options: [
                                ...new Set(campaigns.map((row) => row.kind)),
                            ].map((value) => ({ value, label: value })),
                            test: (row, value) => row.kind === value,
                        },
                    ]}
                    columns={[
                        {
                            id: 'name',
                            header: 'Campaign',
                            cell: (row) => (
                                <span className="font-medium">{row.name}</span>
                            ),
                            sort: (row) => row.name,
                            csv: (row) => row.name,
                        },
                        {
                            id: 'kind',
                            header: 'Type',
                            cell: (row) => row.kind,
                            csv: (row) => row.kind,
                            wide: true,
                        },
                        {
                            id: 'dates',
                            header: 'Runs',
                            cell: (row) =>
                                `${day(row.start)} – ${day(row.end)}`,
                            sort: (row) => row.start,
                            csv: (row) => `${row.start} ${row.end}`,
                        },
                        {
                            id: 'discount',
                            header: 'Discount',
                            cell: (row) => row.discount,
                            csv: (row) => row.discount,
                            wide: true,
                        },
                        {
                            id: 'funded',
                            header: 'Paid for by',
                            cell: (row) => row.fundedBy,
                            csv: (row) => row.fundedBy,
                        },
                        {
                            id: 'orders',
                            header: 'Orders',
                            cell: (row) => row.orders,
                            sort: (row) => row.orders,
                            csv: (row) => row.orders,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => <Status value={row.status} />,
                            csv: (row) => row.status,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={row.name}
                            meta={`${row.kind} · ${day(row.start)} – ${day(row.end)}`}
                            right={`${row.orders} orders`}
                            badges={<Status value={row.status} />}
                        />
                    )}
                />
            ) : (
                <DataTable
                    rows={promoCodes}
                    rowKey={(row) => row.code}
                    exportName="promo-codes-sample"
                    columns={[
                        {
                            id: 'code',
                            header: 'Code',
                            cell: (row) => (
                                <span className="font-mono font-semibold">
                                    {row.code}
                                </span>
                            ),
                            csv: (row) => row.code,
                        },
                        {
                            id: 'discount',
                            header: 'Discount',
                            cell: (row) => row.discount,
                            csv: (row) => row.discount,
                        },
                        {
                            id: 'funded',
                            header: 'Paid for by',
                            cell: (row) => row.fundedBy,
                            csv: (row) => row.fundedBy,
                        },
                        {
                            id: 'uses',
                            header: 'Used',
                            cell: (row) => `${row.uses} of ${row.limit}`,
                            sort: (row) => row.uses,
                            csv: (row) => row.uses,
                        },
                        {
                            id: 'ends',
                            header: 'Ends',
                            cell: (row) => day(row.ends),
                            wide: true,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => <Status value={row.status} />,
                            csv: (row) => row.status,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={row.code}
                            meta={`${row.discount} · ${row.uses}/${row.limit} used`}
                            badges={<Status value={row.status} />}
                        />
                    )}
                />
            )}
        </div>
    );
}

function CampaignDetail({ campaign }: { campaign: Campaign }) {
    const { go } = useCentre();

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('campaigns')}
                backLabel="All campaigns"
                title={campaign.name}
                reference={campaign.id}
                subtitle={`${campaign.kind} · ${day(campaign.start)} – ${day(campaign.end)}`}
                statuses={
                    <>
                        <Status value={campaign.status} />
                        <Status value={campaign.visibility} />
                    </>
                }
                actions={
                    <>
                        {campaign.status === 'running' && (
                            <ActionButton label="Pause" />
                        )}
                        {['draft', 'paused'].includes(campaign.status) && (
                            <ActionButton label="Schedule" variant="primary" />
                        )}
                        {campaign.status !== 'ended' && (
                            <ActionButton
                                label="End now"
                                variant="danger"
                                danger
                            />
                        )}
                    </>
                }
            />
            <Grid className="grid-cols-2 md:grid-cols-4">
                <Figure label="Views" value={count(campaign.views)} />
                <Figure label="Orders" value={campaign.orders} />
                <Figure label="Sales" value={short(campaign.revenue)} />
                <Figure
                    label="Conversion"
                    value={`${campaign.views ? ((campaign.orders / campaign.views) * 100).toFixed(1) : 0}%`}
                />
            </Grid>
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Campaign">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            ['Objective', campaign.objective],
                            ['Discount', campaign.discount],
                            ['Discount paid for by', campaign.fundedBy],
                            [
                                'Shops taking part',
                                campaign.shops
                                    .map((id) => nameOfShop(id))
                                    .join(', '),
                            ],
                        ]}
                    />
                </Block>
                <Block title="Products">
                    <ul className="divide-y divide-line text-sm">
                        {campaign.products.map((id) => {
                            const product = productById(id);

                            return product ? (
                                <li
                                    key={id}
                                    className="flex items-center gap-2.5 py-2"
                                >
                                    <ProductThumb
                                        product={product}
                                        size="h-9 w-9"
                                    />
                                    <Ref to="products" id={id}>
                                        {product.name}
                                    </Ref>
                                    <span className="ml-auto">
                                        {money(product.price)}
                                    </span>
                                </li>
                            ) : null;
                        })}
                    </ul>
                </Block>
            </div>
        </div>
    );
}

/* --------------------------------------------------------------- featured */

export function Featured() {
    const [tab, setTab] = useState<'placements' | 'ranking'>('placements');
    const featuredShops = sampleShops.filter((row) => row.featured);
    const featuredProducts = sampleProducts
        .filter((row) => row.moderation === 'approved')
        .sort((a, b) => b.views - a.views)
        .slice(0, 6);

    return (
        <div className="space-y-5">
            <PageIntro
                title="Featured listings and ranking"
                description="What is placed by hand, and how the rest of the marketplace is ordered."
                tag="sample"
            />
            <SampleNotice>
                Ranking weights are not set. Today the storefront orders
                products by newest first.
            </SampleNotice>
            <Tabs
                label="Featured"
                value={tab}
                onChange={setTab}
                tabs={[
                    { id: 'placements', label: 'Featured placements' },
                    { id: 'ranking', label: 'Ranking factors' },
                ]}
            />
            {tab === 'placements' ? (
                <div className="grid gap-5 lg:grid-cols-2">
                    <Block title={`Featured shops (${featuredShops.length})`}>
                        <ul className="divide-y divide-line text-sm">
                            {featuredShops.map((shop) => (
                                <li
                                    key={shop.id}
                                    className="flex items-center justify-between gap-2 py-2"
                                >
                                    <Ref to="shops" id={shop.id}>
                                        {shop.name}
                                    </Ref>
                                    <ActionButton
                                        label="Remove"
                                        needsReason={false}
                                    />
                                </li>
                            ))}
                        </ul>
                    </Block>
                    <Block
                        title={`Featured products (${featuredProducts.length})`}
                    >
                        <ul className="divide-y divide-line text-sm">
                            {featuredProducts.map((product) => (
                                <li
                                    key={product.id}
                                    className="flex items-center gap-2.5 py-2"
                                >
                                    <ProductThumb
                                        product={product}
                                        size="h-9 w-9"
                                    />
                                    <Ref
                                        to="products"
                                        id={product.id}
                                        className="min-w-0 flex-1 truncate"
                                    >
                                        {product.name}
                                    </Ref>
                                    <ActionButton
                                        label="Remove"
                                        needsReason={false}
                                    />
                                </li>
                            ))}
                        </ul>
                    </Block>
                    <Block title="Paid placements">
                        <p className="text-sm">
                            Paid featuring is not offered. When it is, a paid
                            placement will always show a “Sponsored” label to
                            buyers.
                        </p>
                    </Block>
                </div>
            ) : (
                <Block title="What moves a listing up">
                    <ul className="divide-y divide-line">
                        {rankingFactors.map((factor) => (
                            <li
                                key={factor.id}
                                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
                            >
                                <span className="flex-1">
                                    <span className="block text-sm font-semibold">
                                        {factor.name}
                                    </span>
                                    <span className="text-xs text-muted-ink">
                                        {factor.explanation}
                                    </span>
                                </span>
                                <input
                                    type="range"
                                    min={0}
                                    max={10}
                                    defaultValue={factor.weight}
                                    aria-label={`${factor.name} weight`}
                                    className="w-full accent-brand sm:w-48"
                                />
                                <span className="w-16 text-right text-xs text-muted-ink">
                                    Not set
                                </span>
                            </li>
                        ))}
                    </ul>
                    <div className="mt-3">
                        <ActionButton
                            label="Propose these weights"
                            variant="primary"
                            description="Ranking changes need product approval. Paid placement never changes organic ranking."
                        />
                    </div>
                </Block>
            )}
        </div>
    );
}

/* --------------------------------------------------------------- homepage */

export function Homepage() {
    const [sections, setSections] = useState(homeSections);
    const move = (index: number, by: number) =>
        setSections((rows) => {
            const next = [...rows];
            const [item] = next.splice(index, 1);
            next.splice(index + by, 0, item);

            return next.map((row, i) => ({ ...row, order: i + 1 }));
        });

    return (
        <div className="space-y-5">
            <PageIntro
                title="Homepage and content"
                description="The order of homepage sections, banners and collections."
                tag="sample"
                actions={
                    <ActionButton
                        label="Publish changes"
                        variant="primary"
                        description="The homepage is built in code today. Publishing from here will be possible once it reads these settings."
                    />
                }
            />
            <SampleNotice>
                Reordering and hiding here only changes this preview.
            </SampleNotice>
            <Block title="Homepage sections">
                <ol className="divide-y divide-line">
                    {sections.map((row, index) => (
                        <li
                            key={row.id}
                            className={`flex flex-wrap items-center gap-3 py-2.5 text-sm ${row.visible ? '' : 'opacity-60'}`}
                        >
                            <span className="w-6 text-center font-bold text-muted-ink">
                                {row.order}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block font-semibold">
                                    {row.name}
                                </span>
                                <span className="text-xs text-muted-ink">
                                    {row.kind} · {row.items} · {row.device}
                                    {row.schedule ? ` · ${row.schedule}` : ''}
                                </span>
                            </span>
                            <span className="flex gap-1">
                                <button
                                    type="button"
                                    aria-label={`Move ${row.name} up`}
                                    disabled={index === 0}
                                    onClick={() => move(index, -1)}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line disabled:opacity-40"
                                >
                                    <ArrowUp
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                </button>
                                <button
                                    type="button"
                                    aria-label={`Move ${row.name} down`}
                                    disabled={index === sections.length - 1}
                                    onClick={() => move(index, 1)}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line disabled:opacity-40"
                                >
                                    <ArrowDown
                                        aria-hidden="true"
                                        className="h-4 w-4"
                                    />
                                </button>
                                <button
                                    type="button"
                                    aria-label={
                                        row.visible
                                            ? `Hide ${row.name}`
                                            : `Show ${row.name}`
                                    }
                                    onClick={() =>
                                        setSections((rows) =>
                                            rows.map((item) =>
                                                item.id === row.id
                                                    ? {
                                                          ...item,
                                                          visible:
                                                              !item.visible,
                                                      }
                                                    : item,
                                            ),
                                        )
                                    }
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line"
                                >
                                    {row.visible ? (
                                        <Eye
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                    ) : (
                                        <EyeOff
                                            aria-hidden="true"
                                            className="h-4 w-4"
                                        />
                                    )}
                                </button>
                            </span>
                        </li>
                    ))}
                </ol>
            </Block>
            <Block title="Banners">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {banners.map((banner) => (
                        <figure
                            key={banner.id}
                            className="overflow-hidden rounded-xl border border-line"
                        >
                            <img
                                src={banner.image}
                                alt=""
                                className="aspect-[16/7] w-full object-cover"
                            />
                            <figcaption className="space-y-1 p-3 text-sm">
                                <span className="block font-semibold">
                                    {banner.title}
                                </span>
                                <span className="block text-xs text-muted-ink">
                                    Links to {banner.link} · until{' '}
                                    {day(banner.ends)}
                                </span>
                                <Status value={banner.status} />
                            </figcaption>
                        </figure>
                    ))}
                </div>
            </Block>
        </div>
    );
}

/* ------------------------------------------------------------- moderation */

const caseSection = (row: ModerationCase) => row.target.section as SectionId;

export function Moderation({ record }: ModuleProps) {
    const { go } = useCentre();
    const [tab, setTab] = useState<'cases' | 'risk'>('cases');
    const item = record
        ? moderationCases.find((row) => row.id === record)
        : undefined;

    if (item) {
        return <CaseDetail item={item} />;
    }

    return (
        <div className="space-y-5">
            <PageIntro
                title="Content moderation and risk"
                description="Reported content, and patterns that may mean fraud or abuse."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-4">
                <Figure
                    label="New reports"
                    value={
                        moderationCases.filter((row) => row.status === 'new')
                            .length
                    }
                    tone="warn"
                />
                <Figure
                    label="Being reviewed"
                    value={
                        moderationCases.filter(
                            (row) => row.status === 'reviewing',
                        ).length
                    }
                />
                <Figure
                    label="Risk signals"
                    value={
                        riskSignals.filter((row) =>
                            ['new', 'investigating'].includes(row.status),
                        ).length
                    }
                    tone="bad"
                />
                <Figure
                    label="High-risk"
                    value={
                        riskSignals.filter(
                            (row) =>
                                row.strength === 'high' &&
                                row.status !== 'cleared',
                        ).length
                    }
                    tone="bad"
                />
            </Grid>
            <Tabs
                label="Moderation"
                value={tab}
                onChange={setTab}
                tabs={[
                    {
                        id: 'cases',
                        label: 'Reported content',
                        count: moderationCases.length,
                    },
                    {
                        id: 'risk',
                        label: 'Risk signals',
                        count: riskSignals.length,
                    },
                ]}
            />
            {tab === 'cases' ? (
                <DataTable
                    rows={moderationCases}
                    rowKey={(row) => row.id}
                    onOpen={(row) => go('moderation', row.id)}
                    search={(row) =>
                        `${row.id} ${row.target.label} ${row.reason}`
                    }
                    searchLabel="Case, content or reason"
                    exportName="moderation-sample"
                    filters={[
                        {
                            id: 'kind',
                            label: 'Content',
                            options: [
                                ...new Set(
                                    moderationCases.map((row) => row.kind),
                                ),
                            ].map((value) => ({ value, label: value })),
                            test: (row, value) => row.kind === value,
                        },
                        {
                            id: 'status',
                            label: 'Status',
                            options: [
                                'new',
                                'reviewing',
                                'actioned',
                                'dismissed',
                            ].map((value) => ({ value, label: value })),
                            test: (row, value) => row.status === value,
                        },
                    ]}
                    columns={[
                        {
                            id: 'id',
                            header: 'Case',
                            cell: (row) => (
                                <span className="font-medium">{row.id}</span>
                            ),
                            csv: (row) => row.id,
                        },
                        {
                            id: 'kind',
                            header: 'Content',
                            cell: (row) => row.kind,
                            csv: (row) => row.kind,
                        },
                        {
                            id: 'target',
                            header: 'Reported item',
                            cell: (row) => (
                                <Ref to={caseSection(row)} id={row.target.id}>
                                    {row.target.label}
                                </Ref>
                            ),
                            csv: (row) => row.target.label,
                        },
                        {
                            id: 'reason',
                            header: 'Reason',
                            cell: (row) => row.reason,
                            csv: (row) => row.reason,
                            wide: true,
                        },
                        {
                            id: 'reports',
                            header: 'Reports',
                            cell: (row) => row.reports,
                            sort: (row) => row.reports,
                            csv: (row) => row.reports,
                        },
                        {
                            id: 'assignee',
                            header: 'Assigned',
                            cell: (row) => nameOfAdmin(row.assignee),
                            wide: true,
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => <Status value={row.status} />,
                            csv: (row) => row.status,
                        },
                        {
                            id: 'opened',
                            header: 'Opened',
                            cell: (row) => day(row.opened),
                            sort: (row) => row.opened,
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={row.target.label}
                            meta={`${row.id} · ${row.kind} · ${row.reason}`}
                            badges={<Status value={row.status} />}
                        />
                    )}
                    initialSort={{ id: 'opened', dir: 'desc' }}
                />
            ) : (
                <DataTable
                    rows={riskSignals}
                    rowKey={(row) => row.id}
                    columns={[
                        {
                            id: 'kind',
                            header: 'Signal',
                            cell: (row) => (
                                <span className="font-medium">{row.kind}</span>
                            ),
                        },
                        {
                            id: 'summary',
                            header: 'What was seen',
                            cell: (row) => row.summary,
                            wide: true,
                        },
                        {
                            id: 'subject',
                            header: 'About',
                            cell: (row) => (
                                <Ref
                                    to={row.subject.section as SectionId}
                                    id={row.subject.id}
                                >
                                    {row.subject.label}
                                </Ref>
                            ),
                        },
                        {
                            id: 'strength',
                            header: 'Strength',
                            cell: (row) => (
                                <Pill
                                    tone={
                                        row.strength === 'high'
                                            ? 'red'
                                            : row.strength === 'medium'
                                              ? 'amber'
                                              : 'grey'
                                    }
                                >
                                    {row.strength}
                                </Pill>
                            ),
                        },
                        {
                            id: 'status',
                            header: 'Status',
                            cell: (row) => <Status value={row.status} />,
                        },
                        {
                            id: 'seen',
                            header: 'Seen',
                            cell: (row) => when(row.seen),
                        },
                    ]}
                    mobile={(row) => (
                        <CardLine
                            title={row.kind}
                            meta={`${row.subject.label} · ${row.summary}`}
                            badges={
                                <>
                                    <Status value={row.status} />
                                    <Pill
                                        tone={
                                            row.strength === 'high'
                                                ? 'red'
                                                : 'grey'
                                        }
                                    >
                                        {row.strength}
                                    </Pill>
                                </>
                            }
                        />
                    )}
                />
            )}
            {tab === 'risk' && (
                <p className="text-xs text-muted-ink">
                    Signals are prompts to look, not proof. No account is
                    restricted automatically.
                </p>
            )}
        </div>
    );
}

function CaseDetail({ item }: { item: ModerationCase }) {
    const { go } = useCentre();
    const open = item.status === 'new' || item.status === 'reviewing';

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('moderation')}
                backLabel="All cases"
                title={item.target.label}
                reference={item.id}
                subtitle={`${item.kind} · ${item.reason}`}
                statuses={
                    <>
                        <Status value={item.status} />
                        <Pill tone="grey">{item.reports} reports</Pill>
                    </>
                }
                actions={
                    open ? (
                        <>
                            <ActionButton
                                label="Dismiss"
                                description="Nothing breaks the rules. Reporters are told the outcome."
                            />
                            <ActionButton label="Warn the owner" />
                            <ActionButton
                                label="Hide content"
                                variant="danger"
                                danger
                            />
                            <ActionButton
                                label="Restrict account"
                                variant="danger"
                                danger
                            />
                        </>
                    ) : undefined
                }
            />
            <div className="grid gap-5 lg:grid-cols-2">
                <Block title="Report">
                    <Facts
                        columns="sm:grid-cols-2"
                        items={[
                            [
                                'Reported item',
                                <Ref
                                    key="t"
                                    to={caseSection(item)}
                                    id={item.target.id}
                                >
                                    {item.target.label}
                                </Ref>,
                            ],
                            [
                                'Owner',
                                item.accountId ? (
                                    <Ref key="a" to="users" id={item.accountId}>
                                        {nameOfUser(item.accountId)}
                                    </Ref>
                                ) : (
                                    '—'
                                ),
                            ],
                            ['Reports', item.reports],
                            ['Earlier violations', item.previous],
                            ['Assigned', nameOfAdmin(item.assignee)],
                            ['Decision', item.decision ?? 'Not decided'],
                        ]}
                    />
                    <p className="mt-3 text-xs font-medium text-muted-ink">
                        Evidence
                    </p>
                    <ul className="mt-1 flex flex-wrap gap-2">
                        {item.evidence.map((row) => (
                            <li key={row}>
                                <Pill tone="grey">{row}</Pill>
                            </li>
                        ))}
                    </ul>
                </Block>
                <Block title="History">
                    <Timeline events={item.history} />
                </Block>
            </div>
        </div>
    );
}

/* ---------------------------------------------------------------- reviews */

export function Reviews({ record }: ModuleProps) {
    const { go } = useCentre();
    const item = record ? reviews.find((row) => row.id === record) : undefined;

    if (item) {
        return <ReviewDetail review={item} />;
    }

    const average = reviews.length
        ? (
              reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length
          ).toFixed(1)
        : '—';

    return (
        <div className="space-y-5">
            <PageIntro
                title="Reviews and ratings"
                description="What buyers say about products and shops."
                tag="sample"
            />
            <SampleNotice />
            <Grid className="grid-cols-2 md:grid-cols-4">
                <Figure label="Reviews" value={reviews.length} />
                <Figure label="Average rating" value={average} />
                <Figure
                    label="Reported"
                    value={reviews.filter((row) => row.reported).length}
                    tone="warn"
                />
                <Figure
                    label="Looks suspicious"
                    value={reviews.filter((row) => row.suspicious).length}
                    tone="bad"
                />
            </Grid>
            <DataTable
                rows={reviews}
                rowKey={(row) => row.id}
                onOpen={(row) => go('reviews', row.id)}
                search={(row) =>
                    `${row.id} ${row.text} ${nameOfUser(row.authorId)}`
                }
                searchLabel="Review text, author or RVW-…"
                exportName="reviews-sample"
                filters={[
                    {
                        id: 'rating',
                        label: 'Rating',
                        options: [5, 4, 3, 2, 1].map((value) => ({
                            value: String(value),
                            label: `${value} stars`,
                        })),
                        test: (row, value) => row.rating === Number(value),
                    },
                    {
                        id: 'flag',
                        label: 'Flag',
                        options: [
                            { value: 'reported', label: 'Reported' },
                            { value: 'suspicious', label: 'Suspicious' },
                        ],
                        test: (row, value) =>
                            value === 'reported'
                                ? row.reported
                                : row.suspicious,
                    },
                    {
                        id: 'status',
                        label: 'Status',
                        options: ['published', 'hidden', 'under_review'].map(
                            (value) => ({
                                value,
                                label: value.replace('_', ' '),
                            }),
                        ),
                        test: (row, value) => row.status === value,
                    },
                ]}
                columns={[
                    {
                        id: 'rating',
                        header: 'Rating',
                        cell: (row) => <Stars value={row.rating} />,
                        sort: (row) => row.rating,
                        csv: (row) => row.rating,
                    },
                    {
                        id: 'text',
                        header: 'Review',
                        cell: (row) => (
                            <span className="line-clamp-2">{row.text}</span>
                        ),
                        csv: (row) => row.text,
                    },
                    {
                        id: 'about',
                        header: 'About',
                        cell: (row) =>
                            row.productId
                                ? productById(row.productId)?.name
                                : nameOfShop(row.shopId),
                        wide: true,
                    },
                    {
                        id: 'author',
                        header: 'By',
                        cell: (row) => nameOfUser(row.authorId),
                        csv: (row) => nameOfUser(row.authorId),
                        wide: true,
                    },
                    {
                        id: 'status',
                        header: 'Status',
                        cell: (row) => (
                            <span className="flex flex-wrap gap-1">
                                <Status value={row.status} />
                                {row.reported && (
                                    <Pill tone="red">Reported</Pill>
                                )}
                                {row.suspicious && (
                                    <Pill tone="amber">Suspicious</Pill>
                                )}
                            </span>
                        ),
                        csv: (row) => row.status,
                    },
                    {
                        id: 'at',
                        header: 'Date',
                        cell: (row) => day(row.at),
                        sort: (row) => row.at,
                        csv: (row) => row.at,
                    },
                ]}
                mobile={(row) => (
                    <CardLine
                        title={row.text}
                        meta={`${row.rating} ★ · ${nameOfUser(row.authorId)} · ${day(row.at)}`}
                        badges={
                            <>
                                <Status value={row.status} />
                                {row.reported && (
                                    <Pill tone="red">Reported</Pill>
                                )}
                            </>
                        }
                    />
                )}
                initialSort={{ id: 'at', dir: 'desc' }}
            />
        </div>
    );
}

function Stars({ value }: { value: number }) {
    return (
        <span
            className="inline-flex items-center gap-0.5"
            aria-label={`${value} out of 5`}
        >
            {[1, 2, 3, 4, 5].map((n) => (
                <Star
                    key={n}
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                />
            ))}
        </span>
    );
}

function ReviewDetail({ review }: { review: Review }) {
    const { go } = useCentre();

    return (
        <div className="space-y-5">
            <SampleNotice />
            <RecordHeader
                back={() => go('reviews')}
                backLabel="All reviews"
                title={`${review.rating}-star review`}
                reference={review.id}
                subtitle={`By ${nameOfUser(review.authorId)} · ${day(review.at)}`}
                statuses={
                    <>
                        <Status value={review.status} />
                        {review.reported && <Pill tone="red">Reported</Pill>}
                        {review.suspicious && (
                            <Pill tone="amber">Suspicious</Pill>
                        )}
                    </>
                }
                actions={
                    <>
                        {review.status !== 'hidden' ? (
                            <ActionButton
                                label="Hide review"
                                variant="danger"
                                danger
                                description="Only for reviews that break the rules. A low rating alone is not a reason."
                            />
                        ) : (
                            <ActionButton
                                label="Publish again"
                                variant="primary"
                            />
                        )}
                        {review.reported && (
                            <ActionButton label="Dismiss report" />
                        )}
                    </>
                }
            />
            <Block title="Review">
                <Stars value={review.rating} />
                <p className="mt-2 text-sm">{review.text}</p>
                <div className="mt-4">
                    <Facts
                        columns="sm:grid-cols-2 lg:grid-cols-4"
                        items={[
                            [
                                'Author',
                                <Ref key="a" to="users" id={review.authorId}>
                                    {nameOfUser(review.authorId)}
                                </Ref>,
                            ],
                            [
                                'Product',
                                review.productId ? (
                                    <Ref
                                        key="p"
                                        to="products"
                                        id={review.productId}
                                    >
                                        {productById(review.productId)?.name}
                                    </Ref>
                                ) : (
                                    '—'
                                ),
                            ],
                            [
                                'Shop',
                                <Ref key="s" to="shops" id={review.shopId}>
                                    {nameOfShop(review.shopId)}
                                </Ref>,
                            ],
                            [
                                'Dispute',
                                review.disputeId ? (
                                    <Ref
                                        key="d"
                                        to="disputes"
                                        id={review.disputeId}
                                    />
                                ) : (
                                    '—'
                                ),
                            ],
                        ]}
                    />
                </div>
            </Block>
        </div>
    );
}
