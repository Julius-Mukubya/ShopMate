<?php

namespace App\Services;

use App\Models\BrokerProfile;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Lets a broker set how their public shop looks. The address (slug) is made
 * once and never changes, so links people already shared keep working.
 */
class BrokerShopService
{
    public function __construct(private readonly ProductImageService $images) {}

    /**
     * @param  array{shop_name: string, description?: string|null}  $data
     */
    public function update(User $broker, array $data, ?UploadedFile $logo, ?UploadedFile $cover, bool $removeLogo = false, bool $removeCover = false): BrokerProfile
    {
        $disk = (string) config('catalog.images.disk', 'public');
        $stale = [];

        $profile = DB::transaction(function () use ($broker, $data, $logo, $cover, $removeLogo, $removeCover, &$stale): BrokerProfile {
            $profile = BrokerProfile::forBroker($broker);
            $profile = BrokerProfile::query()->lockForUpdate()->findOrFail($profile->id);

            $changes = [
                'display_name' => trim($data['shop_name']),
                'bio' => ($description = trim((string) ($data['description'] ?? ''))) === '' ? null : $description,
                'needs_completion' => false,
            ];

            foreach (['logo' => [$logo, $removeLogo, 'logo_path', 400], 'cover' => [$cover, $removeCover, 'cover_path', 1600]] as $label => [$file, $remove, $column, $size]) {
                if ($file instanceof UploadedFile) {
                    $stale[] = $profile->{$column};
                    $changes[$column] = $this->images->storeBanner($file, $size, 'brokers');
                } elseif ($remove) {
                    $stale[] = $profile->{$column};
                    $changes[$column] = null;
                }
            }

            $profile->update($changes);

            return $profile;
        });

        foreach (array_filter($stale) as $path) {
            Storage::disk($disk)->delete($path);
        }

        return $profile;
    }
}
