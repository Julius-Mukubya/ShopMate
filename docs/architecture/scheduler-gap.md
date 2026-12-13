# Deployment prerequisites: scheduler and queue worker

The application relies on two background processes. `docs/DEPLOYMENT.md` mentions that deployment restarts queue workers but does not describe how either process is started. This note records what must be running. It does not change deployment or infrastructure.

## 1. Scheduler

Laravel's scheduler (`php artisan schedule:run`) must be run **every minute**, for example from cron. The tasks are declared in `routes/console.php`.

| Command                           | When   | Purpose                                                 |
| --------------------------------- | ------ | ------------------------------------------------------- |
| `shopmate:remind-cash-collection` | Daily  | Reminds shops about cash they have to hand in           |
| `shopmate:expire-requests`        | Hourly | Records expired product requests                        |
| `shopmate:prune-product-images`   | Weekly | Removes product photo files that no product refers to   |
| `shopmate:prune-request-images`   | Weekly | Removes request and offer photo files nothing refers to |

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

Product requests follow this: whether a request is expired is decided from `expires_at` (`SourcingRequest::effectiveStatus()`, `scopeLive()`), and offers on a request past its expiry are refused inside the same locked transaction. Notices are deduplicated by a unique key (`request_notifications`), so a retried or repeated job never tells anyone twice.

## For the maintainers

Someone with server access should confirm that both the scheduler and a queue worker run in production before the request notifications are relied on. Until then displayed statuses and rules stay correct, but notices and tidy-up tasks may lag.
