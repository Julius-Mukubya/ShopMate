<?php

namespace App\Services;

use App\Models\Conversation;
use App\Models\ConversationMessage;
use App\Models\StoreMessage;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Support\Workspace;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Conversations between people. Only participants read a thread. Contact
 * details are never added to messages by the platform.
 */
class MessagingService
{
    /** The one direct conversation between two people, created when first needed. */
    public function between(User $a, User $b, ?string $subject = null): Conversation
    {
        if ($a->id === $b->id) {
            throw ValidationException::withMessages(['recipient' => 'You can’t message yourself.']);
        }

        $key = self::pairKey($a->id, $b->id);

        return DB::transaction(function () use ($a, $b, $key, $subject): Conversation {
            $conversation = Conversation::query()->firstOrCreate(['pair_key' => $key], ['subject' => $subject]);
            $conversation->participants()->syncWithoutDetaching([$a->id, $b->id]);

            return $conversation;
        });
    }

    public function send(Conversation $conversation, User $sender, string $body): ConversationMessage
    {
        abort_unless($conversation->hasParticipant($sender), 403);

        if ($sender->isClosed() || $sender->isSuspended()) {
            abort(403);
        }

        $message = DB::transaction(function () use ($conversation, $sender, $body): ConversationMessage {
            $message = $conversation->messages()->create(['sender_id' => $sender->id, 'body' => $body]);
            $conversation->update(['last_message_at' => now()]);
            $conversation->participants()->updateExistingPivot($sender->id, ['last_read_at' => now()]);

            return $message;
        });

        foreach ($conversation->participants()->whereKeyNot($sender->id)->get() as $recipient) {
            $recipient->notify(new AppNotice('messages', "New message from {$sender->name}", mb_substr($body, 0, 140), Workspace::messageUrl($recipient, $conversation->id)));
        }

        return $message;
    }

    public function markRead(Conversation $conversation, User $user): void
    {
        $conversation->participants()->updateExistingPivot($user->id, ['last_read_at' => now()]);
    }

    /** Copies old store messages into conversations. Originals stay; safe to run twice. */
    public function copyStoreMessages(): int
    {
        $copied = 0;

        StoreMessage::query()->orderBy('id')
            ->whereNotExists(fn ($q) => $q->from('conversation_messages')->whereColumn('conversation_messages.store_message_id', 'store_messages.id'))
            ->chunkById(200, function ($messages) use (&$copied): void {
                foreach ($messages as $old) {
                    $sender = User::query()->find($old->sender_id);
                    $recipient = User::query()->find($old->recipient_id);

                    if ($sender === null || $recipient === null || $sender->id === $recipient->id) {
                        continue;
                    }

                    $conversation = $this->between($sender, $recipient);
                    (new ConversationMessage)->forceFill([
                        'conversation_id' => $conversation->id,
                        'sender_id' => $sender->id,
                        'body' => $old->body,
                        'store_message_id' => $old->id,
                        'created_at' => $old->created_at,
                        'updated_at' => $old->created_at,
                    ])->save();
                    if ($conversation->last_message_at === null || $conversation->last_message_at->lt($old->created_at)) {
                        $conversation->update(['last_message_at' => $old->created_at]);
                    }
                    $copied++;
                }
            });

        return $copied;
    }

    private static function pairKey(int $a, int $b): string
    {
        return 'direct:'.min($a, $b).':'.max($a, $b);
    }
}
