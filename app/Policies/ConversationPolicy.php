<?php

namespace App\Policies;

use App\Models\Conversation;
use App\Models\User;

/** Only the people in a conversation can read or write in it. */
class ConversationPolicy
{
    public function view(User $user, Conversation $conversation): bool
    {
        return $conversation->hasParticipant($user);
    }

    public function send(User $user, Conversation $conversation): bool
    {
        return $conversation->hasParticipant($user) && ! $user->isClosed() && ! $user->isSuspended();
    }
}
