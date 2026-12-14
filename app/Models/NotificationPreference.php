<?php

namespace App\Models;

use App\Notifications\AppNotice;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Which channels a person wants for one topic.
 *
 * @property int $id
 * @property int $user_id
 * @property string $topic
 * @property bool $in_app
 * @property bool $email
 * @property bool $sms
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['user_id', 'topic', 'in_app', 'push', 'email', 'sms'])]
class NotificationPreference extends Model
{
    protected function casts(): array
    {
        return [
            'in_app' => 'boolean',
            'push' => 'boolean',
            'email' => 'boolean',
            'sms' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    /**
     * Every topic with the person's choice for it, for the settings screens.
     *
     * @return list<array{topic: string, label: string, essential: bool, inApp: bool, push: bool}>
     */
    public static function topicsFor(User $user): array
    {
        $saved = self::query()->where('user_id', $user->id)->get()->keyBy('topic');
        $topics = [];

        foreach (AppNotice::TOPICS as $topic => $label) {
            $essential = in_array($topic, AppNotice::ESSENTIAL, true);
            $topics[] = [
                'topic' => $topic,
                'label' => $label,
                'essential' => $essential,
                'inApp' => $essential || (bool) ($saved[$topic]->in_app ?? true),
                'push' => (bool) ($saved[$topic]->push ?? true),
            ];
        }

        return $topics;
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
