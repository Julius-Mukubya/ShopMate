<?php

namespace App\Support\AdminCentre\Sections;

use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * Aire BI has its own screen (resources/js/components/admin-centre/modules/bi). This entry makes it a page of the Centre
 * for the Super Admin only; the data is served by App\Http\Controllers\Admin\BiController.
 *
 * @extends Section<Model>
 */
class BiSection extends Section
{
    public function viewers(): array
    {
        return [];
    }

    public function title(): string
    {
        return 'Aire BI';
    }

    public function description(): string
    {
        return 'Business intelligence and market analytics for the whole marketplace.';
    }

    protected function query(Request $request): ?Builder
    {
        return null;
    }

    public function columns(): array
    {
        return [];
    }

    protected function row(Model $record): array
    {
        return [];
    }
}
