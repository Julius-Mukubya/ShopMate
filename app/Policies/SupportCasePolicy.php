<?php

namespace App\Policies;

use App\Models\SupportCase;
use App\Models\User;
use App\Services\SupportService;

/** A ticket is seen and answered by the person who raised it and by support staff. Nobody else. */
class SupportCasePolicy
{
    public function view(User $user, SupportCase $case): bool
    {
        return $case->user_id === $user->id || SupportService::isAgent($user);
    }

    public function reply(User $user, SupportCase $case): bool
    {
        return $this->view($user, $case) && ($case->status !== 'closed' || SupportService::isAgent($user));
    }
}
