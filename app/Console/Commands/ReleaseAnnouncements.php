<?php

namespace App\Console\Commands;

use App\Services\AnnouncementService;
use Illuminate\Console\Command;

class ReleaseAnnouncements extends Command
{
    protected $signature = 'shopmate:release-announcements';

    protected $description = 'Publish scheduled announcements whose start time has come';

    public function handle(AnnouncementService $announcements): int
    {
        $this->info($announcements->releaseDue().' announcement(s) released.');

        return self::SUCCESS;
    }
}
