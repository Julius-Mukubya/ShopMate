# Deployment prerequisites: scheduler and queue worker

The application relies on two background processes. `docs/DEPLOYMENT.md` mentions that deployment restarts queue workers but does not describe how either process is started. This note records what must be running. It does not change deployment or infrastructure.

## 1. Scheduler

Laravel's scheduler (`php artisan schedule:run`) must be run **every minute**, for example from cron. The tasks are declared in `routes/console.php`.

| Command                           | When         | Purpose                                                                                                               |
| --------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `shopmate:remind-cash-collection` | Daily        | Reminds shops about cash they have to hand in                                                                         |
| `shopmate:expire-requests`        | Hourly       | Records expired requests and releases lapsed offer holds                                                              |
| `shopmate:release-announcements`  | Every minute | Publishes scheduled announcements whose start time has passed (also sends their notices)                              |
| `shopmate:prune-product-images`   | Weekly       | Removes product photo files that no product refers to                                                                 |
| `shopmate:prune-request-images`   | Weekly       | Removes request and offer photo files nothing refers to                                                               |
| `bi:aggregate`                    | Hourly       | Rebuilds today's and yesterday's Aire BI daily summaries                                                              |
| `bi:insights`                     | Daily 06:00  | Generates Aire BI insights from the rules in `InsightEngine`                                                          |
| `bi:prune`                        | Weekly       | Removes Aire BI raw events, sessions, exports and coordinates past their retention (only after the day is summarised) |

Exact commands for the people who run the server (this note does not change the server):

```bash
# cron, every minute
* * * * * cd /path/to/app && php artisan schedule:run >> /dev/null 2>&1

# process manager (Supervisor or systemd), always running
php artisan queue:work --sleep=3 --tries=3 --max-time=3600

# after each deployment
php artisan queue:restart
```

Photos of offers and of request-only products are on the private disk (`PRODUCT_PRIVATE_IMAGE_DISK`, default `local`, stored under `storage/app/private`). That folder must be writable, kept between deployments and included in backups. `shopmate:prune-request-images` covers both disks and never removes a file that an offer, request or product still refers to.

## 2. Queue worker

Queue connection defaults to `database` (`QUEUE_CONNECTION`). A worker (`php artisan queue:work`) must run continuously under a process manager such as Supervisor or systemd, and be restarted on each deployment (`queue:restart`).

Jobs that need it:

| Job                     | Purpose                                                              |
| ----------------------- | -------------------------------------------------------------------- |
| `NotifyMatchingTraders` | Finds every trader a new or renewed product request is relevant to   |
| `NotifyTraderBatch`     | Tells one batch of 200 traders; duplicates are prevented in the data |

Without a worker, the jobs wait in the `jobs` table and traders are not told about new requests. Nothing is lost: once a worker runs, the waiting jobs are processed.

## Rule for new features

Correctness must never depend on either process. A scheduled command may tidy data or send reminders, and a queued job may deliver notices, but every rule is also enforced when the record is read or acted on.

Product requests follow this, including the 48-hour hold on a chosen offer (`RequestPurchaseService::refresh()` lets a lapsed hold go whenever the request, cart or checkout is touched): whether a request is expired is decided from `expires_at` (`SourcingRequest::effectiveStatus()`, `scopeLive()`), and offers on a request past its expiry are refused inside the same locked transaction. Notices are deduplicated by a unique key (`request_notifications`), so a retried or repeated job never tells anyone twice.

## For the maintainers

Someone with server access should confirm that both the scheduler and a queue worker run in production before the request notifications are relied on. Until then displayed statuses and rules stay correct, but notices and tidy-up tasks may lag.

## 3. Aire BI additions

- The export job `App\Analytics\Jobs\GenerateExport` runs on the queue and may take up to 300 seconds. `DB_QUEUE_RETRY_AFTER` must stay above that (the default is 360), or a running export can be started a second time.
- Without the scheduler the BI dashboards still read live business records, but behavioural summaries are not refreshed, insights are not generated and nothing is pruned. Data Health shows the last run of each task.
- `bi:backfill` is run by hand, once, to summarise history that existed before Aire BI. See [aire-bi.md](aire-bi.md).
