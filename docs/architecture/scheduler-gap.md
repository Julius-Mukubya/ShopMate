# Scheduler gap

Laravel's scheduler (`php artisan schedule:run`, once a minute) is declared in `routes/console.php`, but the production deployment documented in `docs/DEPLOYMENT.md` does not describe a cron entry or a process that runs it. This note records the gap. It does not change deployment or infrastructure.

## What is scheduled

| Command                           | Purpose                                       |
| --------------------------------- | --------------------------------------------- |
| `shopmate:remind-cash-collection` | Reminds shops about cash they have to hand in |
| `shopmate:expire-requests`        | Records expired product requests              |

## Rule for new features

Correctness must never depend on the scheduler. A scheduled command may tidy data or send reminders, but every rule is also enforced when the record is read or acted on.

Product requests follow this: whether a request is expired is decided from `expires_at` (`SourcingRequest::effectiveStatus()`, `scopeLive()`), and offers on a request past its expiry are refused inside the same locked transaction. `shopmate:expire-requests` only writes the stored status and notifies traders.

## For the maintainers

Someone with access to the server should confirm that `schedule:run` runs every minute in production. Until then, reminders (including cash collection) may not be sent, and stored request statuses may lag; displayed statuses and rules stay correct.
