<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A person in a conversation.
 *
 * @property int $id
 * @property int $conversation_id
 * @property int $user_id
 * @property CarbonInterface|null $last_read_at
 */
#[Fillable(['conversation_id', 'user_id', 'last_read_at'])]
class ConversationParticipant extends Model
{
    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'last_read_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Conversation, $this> */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
