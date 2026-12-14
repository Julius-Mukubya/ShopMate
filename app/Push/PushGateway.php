<?php

namespace App\Push;

use App\Models\PushSubscription;

/** Sends one message to one device. The only code that talks to a push service. */
interface PushGateway
{
    public function available(): bool;

    /**
     * @param  array<string, mixed>  $payload
     */
    public function send(PushSubscription $subscription, array $payload): PushResult;
}
