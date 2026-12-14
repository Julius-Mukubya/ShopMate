<?php

namespace App\Jobs;

use App\Models\Announcement;
use App\Services\AnnouncementService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Tells everyone an announcement is for. Safe to run again: nobody is told twice. */
class FanOutAnnouncement implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 300;

    public function __construct(public readonly int $announcementId) {}

    public function handle(AnnouncementService $service): void
    {
        $announcement = Announcement::query()->find($this->announcementId);

        if ($announcement !== null && $announcement->status === 'published') {
            $service->fanOut($announcement);
        }
    }
}
