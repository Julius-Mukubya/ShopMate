<?php

namespace App\Http\Controllers\Admin;

use App\Analytics\Exporter;
use App\Analytics\Filters;
use App\Analytics\Identity;
use App\Analytics\InsightEngine;
use App\Analytics\Jobs\GenerateExport;
use App\Analytics\Modules;
use App\Analytics\Period;
use App\Analytics\Reports\ReportsModule;
use App\Analytics\Settings;
use App\Http\Controllers\Controller;
use App\Models\AdminAction;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Aire BI for the Super Admin. Every route is behind the superadmin role middleware; nothing here changes an order, a
 * payment or any marketplace rule. Figures come from App\Analytics, so the screen and the exports agree.
 */
class BiController extends Controller
{
    public function module(Request $request, string $module): JsonResponse
    {
        $report = Modules::make($module, $request);
        abort_if($report === null, 404);

        return response()->json($report->run());
    }

    public function catalogue(): JsonResponse
    {
        return response()->json([
            'modules' => Modules::list(),
            'periods' => Period::PERIODS,
            'compares' => Period::COMPARES,
            'granularities' => Filters::GRANULARITIES,
            'bases' => Filters::BASES,
            'timezone' => 'Africa/Kampala',
        ]);
    }

    /** Options for a searchable filter. Large lists are searched, never sent whole. */
    public function options(Request $request, string $type): JsonResponse
    {
        $q = mb_substr(trim((string) $request->query('q', '')), 0, 60);
        $like = '%'.str_replace(['%', '_'], ['\\%', '\\_'], $q).'%';
        $parent = (string) $request->query('category', '');
        $opt = fn (string|int $value, string $label): array => ['value' => (string) $value, 'label' => $label];
        $fixed = fn (array $map): array => collect($map)->map(fn ($l, $k): array => $opt($k, is_array($l) ? $l[0] : $l))->values()->all();
        $filter = fn (array $items): array => $q === '' ? $items : array_values(array_filter($items, fn (array $i): bool => mb_stripos($i['label'], $q) !== false));

        $items = match ($type) {
            'category' => $filter(collect((array) config('catalog.categories'))->map(fn ($c, $k): array => $opt($k, (string) $c['name']))->values()->all()),
            'subcategory' => $filter(collect((array) config('catalog.categories'))->when($parent !== '', fn ($c) => $c->only(explode(',', $parent)))->flatMap(fn ($c): array => array_map(fn (string $s): array => $opt($s, $s), (array) $c['subcategories']))->unique('value')->values()->all()),
            'product' => DB::table('products')->where('visibility', 'public')->where('name', 'like', $like)->orderBy('name')->limit(25)->get(['id', 'name'])->map(fn ($p): array => $opt($p->id, $p->name))->all(),
            'supplier' => DB::table('seller_profiles')->where('business_name', 'like', $like)->orderBy('business_name')->limit(25)->get(['user_id', 'business_name'])->map(fn ($p): array => $opt($p->user_id, $p->business_name))->all(),
            'broker' => DB::table('users')->where('role', 'broker')->where('name', 'like', $like)->orderBy('name')->limit(25)->get(['id', 'name'])->map(fn ($p): array => $opt($p->id, $p->name))->all(),
            'business_category' => DB::table('seller_profiles')->whereNotNull('category')->where('category', 'like', $like)->distinct()->orderBy('category')->limit(40)->pluck('category')->map(fn ($d): array => $opt($d, $d))->all(),
            'district' => DB::table('seller_profiles')->whereNotNull('district')->where('district', 'like', $like)->distinct()->orderBy('district')->limit(40)->pluck('district')->map(fn ($d): array => $opt($d, $d))->all(),
            'city' => DB::table('orders')->whereNotNull('shipping_city')->where('shipping_city', 'like', $like)->distinct()->orderBy('shipping_city')->limit(40)->pluck('shipping_city')->map(fn ($d): array => $opt($d, $d))->all(),
            'segment' => $fixed(Filters::SEGMENTS),
            'customer_district' => DB::table('user_addresses')->where('is_default', true)->whereNotNull('district')->where('district', '!=', '')->where('district', 'like', $like)->distinct()->orderBy('district')->limit(40)->pluck('district')->map(fn ($d): array => $opt($d, $d))->all(),
            'campaign' => DB::table('analytics_sessions')->whereNotNull('campaign')->where('campaign', 'like', $like)->distinct()->orderBy('campaign')->limit(40)->pluck('campaign')->map(fn ($d): array => $opt($d, $d))->all(),
            'channel' => $filter(array_map(fn (string $c): array => $opt($c, Identity::label($c)), ['direct', 'google', 'facebook', 'instagram', 'whatsapp', 'tiktok', 'trader_referral', 'search_other', 'other', 'unknown'])),
            'payment_method' => $fixed(Filters::PAYMENT_METHODS),
            'payment_status' => $fixed(Filters::PAYMENT_STATUSES),
            'device' => $fixed(Filters::DEVICES),
            'price_range' => $fixed(Filters::PRICE_RANGES),
            'customer_type' => $fixed(Filters::CUSTOMER_TYPES),
            'order_status' => array_map(fn (string $x): array => $opt($x, ucfirst(str_replace('_', ' ', $x))), ['pending_payment', 'processing', 'shipped', 'delivered', 'cancelled', 'disputed', 'needs_attention']),
            'business_type' => $fixed(['supplier' => 'Supplier', 'broker' => 'Broker']),
            'availability' => $fixed(['in_stock' => 'In stock', 'low' => 'Low stock', 'out' => 'Out of stock']),
            default => abort(404),
        };

        return response()->json(['options' => $items]);
    }

    public function generateInsights(Request $request): JsonResponse
    {
        $period = Period::from($request->query());
        $id = DB::table('analytics_runs')->insertGetId(['kind' => 'insights', 'status' => 'running', 'from_day' => $period->from->toDateString(), 'to_day' => $period->to->toDateString(), 'started_at' => now('UTC')]);
        $result = InsightEngine::generate($period);
        DB::table('analytics_runs')->where('id', $id)->update(['status' => 'done', 'rows' => $result['found'], 'note' => $result['new'].' new', 'finished_at' => now('UTC')]);

        return response()->json($result);
    }

    public function reviewInsight(Request $request, int $insight): JsonResponse
    {
        $data = $request->validate(['status' => ['required', 'in:new,acknowledged,dismissed']]);
        $row = DB::table('analytics_insights')->where('id', $insight)->first();
        abort_if($row === null, 404);

        DB::table('analytics_insights')->where('id', $insight)->update(['status' => $data['status'], 'reviewed_by' => $this->actor($request)->id, 'reviewed_at' => now('UTC')]);

        return response()->json(['ok' => true]);
    }

    public function storeSpend(Request $request): JsonResponse
    {
        $data = $request->validate([
            'source' => ['required', 'string', 'max:40', 'regex:/^[a-z0-9_]+$/'],
            'campaign' => ['nullable', 'string', 'max:60'],
            'spent_on' => ['required', 'date', 'before_or_equal:today'],
            'amount' => ['required', 'numeric', 'min:0', 'max:1000000000'],
            'note' => ['nullable', 'string', 'max:200'],
        ]);
        $actor = $this->actor($request);
        $id = DB::table('analytics_marketing_spend')->insertGetId(['source' => $data['source'], 'campaign' => $data['campaign'] ?? '', 'spent_on' => $data['spent_on'], 'amount' => $data['amount'], 'currency' => 'UGX', 'note' => $data['note'] ?? null, 'created_by' => $actor->id, 'created_at' => now('UTC'), 'updated_at' => now('UTC')]);
        AdminAction::record($actor, 'analytics_spend_recorded', null, ['source' => $data['source'], 'campaign' => $data['campaign'] ?? '', 'amount' => (float) $data['amount'], 'spent_on' => $data['spent_on'], 'id' => $id]);

        return response()->json(['id' => $id]);
    }

    public function destroySpend(Request $request, int $spend): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:500']]);
        $row = DB::table('analytics_marketing_spend')->where('id', $spend)->first();
        abort_if($row === null, 404);
        $actor = $this->actor($request);

        // Only this analytics input row is removed. The full previous entry is kept in the activity log.
        DB::transaction(function () use ($row, $spend, $actor, $data): void {
            AdminAction::record($actor, 'analytics_spend_removed', null, [
                'id' => $spend,
                'source' => $row->source,
                'campaign' => $row->campaign,
                'amount' => (float) $row->amount,
                'currency' => $row->currency,
                'spent_on' => $row->spent_on,
                'note' => $row->note,
                'entered_by' => $row->created_by,
                'entered_at' => $row->created_at,
                'removed_at' => now('UTC')->toDateTimeString(),
            ], null, $data['reason']);
            DB::table('analytics_marketing_spend')->where('id', $spend)->delete();
        });

        return response()->json(['ok' => true]);
    }

    public function saveSettings(Request $request): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:500'], 'values' => ['required', 'array']]);
        $errors = Settings::save($this->actor($request), $data['values'], $data['reason']);

        return $errors === [] ? response()->json(['ok' => true]) : response()->json(['message' => 'Some settings need correcting.', 'errors' => array_map(fn ($e): array => [$e], $errors)], 422);
    }

    public function queueExport(Request $request): JsonResponse
    {
        $data = $request->validate([
            'report' => ['required', 'string', 'in:'.implode(',', array_keys(ReportsModule::TEMPLATES))],
            'format' => ['required', 'in:'.implode(',', Exporter::FORMATS)],
            'params' => ['nullable', 'array'],
        ]);
        $params = Arr::only($data['params'] ?? [], ['period', 'from', 'to', 'compare', 'compare_from', 'compare_to', 'granularity', 'basis', 'view', ...Filters::KEYS]);
        $actor = $this->actor($request);
        $id = DB::table('analytics_exports')->insertGetId(['user_id' => $actor->id, 'report' => $data['report'], 'format' => $data['format'], 'params' => json_encode($params), 'status' => 'queued', 'created_at' => now('UTC'), 'updated_at' => now('UTC')]);
        AdminAction::record($actor, 'analytics_export_requested', null, ['report' => $data['report'], 'format' => $data['format'], 'id' => $id]);

        // A short period is small enough to build now. Anything longer goes to the database queue so a web
        // process is never held for it; the Reports page shows it as queued until a worker has built it.
        $period = Period::from($params);

        if ($period->key !== 'all' && $period->days() <= GenerateExport::SMALL_DAYS) {
            GenerateExport::dispatchSync($id);
        } else {
            GenerateExport::dispatch($id);
        }

        return response()->json(['id' => $id]);
    }

    public function download(Request $request, int $export): StreamedResponse
    {
        $row = DB::table('analytics_exports')->where('id', $export)->first();
        abort_if($row === null || $row->status !== 'ready' || $row->path === null || ($row->expires_at !== null && $row->expires_at < now('UTC')->toDateTimeString()), 404);
        abort_unless(Storage::disk('local')->exists($row->path), 404);
        AdminAction::record($this->actor($request), 'analytics_export_downloaded', null, ['report' => $row->report, 'id' => $export]);

        return Storage::disk('local')->download($row->path, 'aire-bi-'.$row->report.'-'.now('Africa/Kampala')->format('Ymd').'.'.$row->format);
    }

    private function actor(Request $request): User
    {
        /** @var User $user */
        $user = $request->user();

        return $user;
    }
}
