<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\AdminCentre\Registry;
use App\Support\AdminCentre\Section;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The JSON behind every Admin Centre and staff workspace page. Each
 * section decides who may see and do what; this controller only routes.
 */
class CentreController extends Controller
{
    public function index(Request $request, string $section): JsonResponse
    {
        [$viewer, $page] = $this->open($request, $section);
        $list = $page->listing($request);

        return response()->json([
            'section' => $section,
            'title' => $page->title(),
            'description' => $page->description(),
            'empty' => $page->empty(),
            'columns' => $page->columns(),
            'filters' => $page->filters(),
            'summary' => $request->integer('page', 1) <= 1 ? $page->summary($viewer) : [],
            'series' => $request->integer('page', 1) <= 1 ? $page->series() : [],
            'creator' => $page->creator($viewer),
            'records' => $page->hasRecords(),
            'rows' => array_values($list->items()),
            'page' => ['current' => $list->currentPage(), 'last' => $list->lastPage(), 'total' => $list->total(), 'perPage' => $list->perPage()],
        ]);
    }

    public function show(Request $request, string $section, string $record): JsonResponse
    {
        [$viewer, $page] = $this->open($request, $section);
        $model = $this->record($page, $record);

        return response()->json([
            'id' => $record,
            'detail' => $page->detail($model, $viewer),
            'actions' => $page->actions($model, $viewer),
        ]);
    }

    public function act(Request $request, string $section, string $record, string $action): JsonResponse
    {
        [$viewer, $page] = $this->open($request, $section);
        $model = $this->record($page, $record);

        if (! in_array($action, array_column($page->actions($model, $viewer), 'id'), true)) {
            abort(403, 'This action is not available to you for this record.');
        }

        $message = $page->act($model, $action, $this->input($request), $viewer);
        $fresh = $page->find($record);

        return response()->json([
            'message' => $message,
            'detail' => $fresh === null ? null : $page->detail($fresh, $viewer),
            'actions' => $fresh === null ? [] : $page->actions($fresh, $viewer),
        ]);
    }

    public function create(Request $request, string $section): JsonResponse
    {
        [$viewer, $page] = $this->open($request, $section);
        abort_if($page->creator($viewer) === null, 403);

        return response()->json(['message' => $page->create($this->input($request), $viewer)]);
    }

    /** The pages the signed-in staff member may open. */
    public function pages(Request $request): JsonResponse
    {
        $viewer = $request->user();
        abort_unless($viewer instanceof User && $viewer->isStaff(), 403);

        return response()->json(['pages' => Registry::visibleTo($viewer)]);
    }

    /** @return array{0: User, 1: Section<Model>} */
    private function open(Request $request, string $section): array
    {
        $viewer = $request->user();
        abort_unless($viewer instanceof User && $viewer->isStaff(), 403);

        $page = Registry::get($section);
        abort_if($page === null, 404);
        abort_unless($page->canView($viewer), 403);

        return [$viewer, $page];
    }

    /**
     * @param  Section<Model>  $page
     */
    private function record(Section $page, string $record): Model
    {
        $model = $page->find($record);
        abort_if($model === null, 404);

        return $model;
    }

    /** @return array<string, mixed> */
    private function input(Request $request): array
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
            'fields' => ['nullable', 'array'],
            'fields.*' => ['nullable', 'string', 'max:5000'],
        ]);

        return ['reason' => $validated['reason'] ?? null] + (array) ($validated['fields'] ?? []);
    }
}
