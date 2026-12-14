<?php

namespace App\Push;

/** What a push service said: delivered, gone for good (remove the device), or failed for now. */
final class PushResult
{
    private function __construct(public readonly string $state, public readonly ?int $status = null, public readonly ?string $reason = null) {}

    public static function delivered(?int $status = null): self
    {
        return new self('delivered', $status);
    }

    public static function gone(?int $status = null, ?string $reason = null): self
    {
        return new self('gone', $status, $reason);
    }

    public static function failed(?int $status = null, ?string $reason = null): self
    {
        return new self('failed', $status, $reason);
    }

    public function isDelivered(): bool
    {
        return $this->state === 'delivered';
    }

    public function isGone(): bool
    {
        return $this->state === 'gone';
    }
}
