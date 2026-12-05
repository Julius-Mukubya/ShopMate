<?php

namespace App\Http\Controllers;

use App\Enums\SupplierApplicationStatus;
use App\Http\Requests\SupplierApplicationStepRequest;
use App\Models\SupplierApplication;
use App\Models\User;
use App\Services\ProductImageService;
use App\Services\SupplierApplicationService;
use App\Support\BusinessAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/** The applicant's side: saving each step, sending, and starting again. */
class SupplierApplicationController extends Controller
{
    public function __construct(private readonly SupplierApplicationService $applications) {}

    public function step(SupplierApplicationStepRequest $request, ProductImageService $images, int $step): RedirectResponse
    {
        $user = $this->user($request);
        $application = $this->applications->open($user);

        if ($application === null || ! $application->status->isEditable()) {
            if (($reason = BusinessAccess::supplierApplicationBlock($user)) !== null || $application?->status === SupplierApplicationStatus::Submitted) {
                throw ValidationException::withMessages(['application' => $reason ?? 'Your application is with our team and cannot be changed now.']);
            }

            abort_if($application !== null && $application->status !== SupplierApplicationStatus::Rejected, 403);

            $application = $this->applications->start($user);
        }

        $data = $request->safe()->except(['logo', 'remove_logo']);
        $this->applications->saveStep($application, $step, $data);

        if ($step === 1) {
            $this->updateLogo($request, $application, $images, $user);
        }

        return back();
    }

    public function submit(Request $request): RedirectResponse
    {
        $user = $this->user($request);
        $application = $this->applications->open($user);
        abort_if($application === null, 404);

        $this->applications->submit($application, $user, $request->boolean('terms'));

        return back()->with('success', "Application {$application->reference} sent.");
    }

    /** After "not approved", begin a fresh application. The old one is kept. */
    public function restart(Request $request): RedirectResponse
    {
        $user = $this->user($request);
        $application = $this->applications->open($user);

        abort_unless($application?->status === SupplierApplicationStatus::Rejected, 403);

        if (($reason = BusinessAccess::supplierApplicationBlock($user)) !== null) {
            throw ValidationException::withMessages(['application' => $reason]);
        }

        $this->applications->restart($user);

        return back();
    }

    private function updateLogo(Request $request, SupplierApplication $application, ProductImageService $images, User $user): void
    {
        $disk = (string) config('catalog.images.disk', 'public');

        if ($request->hasFile('logo')) {
            $old = $application->logo_path;
            $application->update(['logo_path' => $images->storeLogo($request->file('logo'), $user->id)]);

            if ($old !== null) {
                Storage::disk($disk)->delete($old);
            }
        } elseif ($request->boolean('remove_logo') && $application->logo_path !== null) {
            Storage::disk($disk)->delete($application->logo_path);
            $application->update(['logo_path' => null]);
        }
    }

    private function user(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }
}
