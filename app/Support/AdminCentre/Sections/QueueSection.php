<?php

namespace App\Support\AdminCentre\Sections;

use App\Models\User;
use App\Support\AdminCentre\Registry;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * A page made of counted work queues, each linking to the page where the
 * work is done. Only queues the viewer may open are listed.
 *
 * @extends Section<Model>
 */
abstract class QueueSection extends Section
{
    /** @return list<array{section: string, label: string, count: int|float|string, kind?: string, note?: string}> */
    abstract protected function queues(User $viewer): array;

    protected function query(Request $request): ?Builder
    {
        return null;
    }

    public function columns(): array
    {
        return [self::col('label', 'Item'), self::col('count', 'Count'), self::col('note', 'Notes')];
    }

    protected function row(Model $record): array
    {
        return [];
    }

    public function listing(Request $request): LengthAwarePaginator
    {
        $viewer = $request->user();

        if (! $viewer instanceof User) {
            return self::paginateArray([], $request);
        }

        $rows = [];

        foreach ($this->queues($viewer) as $i => $queue) {
            $target = Registry::get($queue['section']);

            if ($target === null || ! $target->canView($viewer)) {
                continue;
            }

            $count = $queue['count'];
            $rows[] = [
                'id' => (string) $i,
                'label' => $queue['label'],
                'count' => ($queue['kind'] ?? 'count') === 'money' && is_numeric($count) ? 'UGX '.number_format((float) $count) : (is_numeric($count) ? number_format((float) $count) : $count),
                'note' => $queue['note'] ?? '',
                'link' => ['section' => $queue['section']],
            ];
        }

        return self::paginateArray($rows, $request);
    }
}
