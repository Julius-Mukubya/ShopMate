<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One message in a conversation.
 *
 * @property int $id
 * @property int $conversation_id
 * @property int|null $sender_id
 * @property string $body
 * @property int|null $store_message_id
 * @property CarbonInterface|null $hidden_at
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
#[Fillable(['conversation_id', 'sender_id', 'body', 'store_message_id', 'hidden_at'])]
class ConversationMessage extends Model
{
    protected function casts(): array
    {
        return [
            'hidden_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Conversation, $this> */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    /** @return BelongsTo<User, $this> */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
