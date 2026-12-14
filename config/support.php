<?php

return [
    // Where evidence files are kept. Private: nothing here is publicly served.
    'attachments_disk' => env('SUPPORT_ATTACHMENTS_DISK', 'local'),
    // Hours support has to answer a new ticket or a customer's reply before it counts as overdue.
    'response_hours' => ['normal' => (int) env('SUPPORT_RESPONSE_HOURS', 24), 'high' => (int) env('SUPPORT_RESPONSE_HOURS_HIGH', 8)],
];
