<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Minishlink\WebPush\VAPID;

class PushKeys extends Command
{
    protected $signature = 'shopmate:push-keys';

    protected $description = 'Create a VAPID key pair for background notifications (prints it; changes nothing)';

    public function handle(): int
    {
        $keys = VAPID::createVapidKeys();
        $this->line('Add these to the server environment. The private key is a secret: do not commit or share it.');
        $this->newLine();
        $this->line('VAPID_PUBLIC_KEY='.$keys['publicKey']);
        $this->line('VAPID_PRIVATE_KEY='.$keys['privateKey']);
        $this->line('VAPID_SUBJECT=mailto:you@example.com');
        $this->newLine();
        $this->warn('Changing the keys later disconnects every device that already turned notifications on.');

        return self::SUCCESS;
    }
}
