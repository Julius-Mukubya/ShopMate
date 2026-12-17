# Reference numbers

**Mandatory standard.** Every reference or number that the system generates for a record, and that people may quote, read out or print, comes from `App\Services\ReferenceService`. Do not build one with `Str::random()`, `uniqid()`, `random_int()`, a counter, a timestamp or `id`.

## Format

`PREFIX-XXXX-XXXX`: a three-letter prefix for the kind of record, then eight random characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (no 0, 1, I, L or O, so it can be read out over the phone). Example: `ORD-7K9M-4X2P`. The characters come from `random_int()`, which is cryptographically secure. There are about 8.5 × 10^11 values per prefix.

| Kind                 | Prefix | Table and column                                                     |
| -------------------- | ------ | -------------------------------------------------------------------- |
| Order                | `ORD`  | `orders.order_number`                                                |
| Supplier application | `SUP`  | `supplier_applications.reference`                                    |
| Broker application   | `BRK`  | `supplier_applications.reference` (`kind`)                           |
| Payment attempt      | `PMT`  | `payment_attempts.reference`                                         |
| Settlement           | `STL`  | `settlements.reference`                                              |
| Delivery             | `DLV`  | `deliveries.reference`                                               |
| Refund               | `RFD`  | `refunds.reference`                                                  |
| Payout               | `PAY`  | `payouts.payout_number` (`reference` is Finance's payment reference) |
| Dispute              | `DSP`  | `disputes.reference`                                                 |
| Return request       | `RET`  | `return_requests.reference`                                          |
| Support ticket       | `TKT`  | `support_cases.reference`                                            |
| Reported issue       | `ISS`  | `content_reports.reference`                                          |
| Commission rule      | `CMR`  | `commission_rules.reference`                                         |
| Commission payment   | `CMP`  | `commission_payments.reference`                                      |
| Buyer request        | `REQ`  | `sourcing_requests.reference`                                        |

Ledger entries, offers and campaigns have no reference. They are not quoted by people, and ledger entries are idempotent by `(source_type, source_id, entry_type, account_type)`.

## How it works

1. `ReferenceService::issue($type)` draws a value and **claims** it by inserting it into `issued_references` (`reference` has a unique index) with one `INSERT IGNORE` style statement (`insertOrIgnore`). If the row already existed, nothing was inserted and a new value is drawn, up to 25 times. There is no exception to catch, so simultaneous requests cannot fail each other, on SQLite or MariaDB.
2. The trait `App\Models\Concerns\HasReference` calls it in the model's `creating` event, so every way of creating a record (controllers, services, seeders, factories, tests) gets one. A value that is already set is kept and registered, never replaced.
3. Each table also has its own unique index on the column, which is the last line of defence.
4. `issued_references` is never deleted from. A reference is therefore never issued twice, even after the record is deleted, cancelled or archived. (If the transaction that creates a record is rolled back before commit, nobody was ever shown the value, so it is released with it.)

## Adding a reference to a new kind of record

1. Add the kind and a unique prefix to `ReferenceService::PREFIXES`.
2. Add a nullable `reference` column (`string(20)`) with a unique index named `{table}_reference_unique`, in a migration written to be re-run safely.
3. Use `HasReference` in the model and implement `referenceType()` (and `referenceColumn()` if the column is not `reference`).
4. Add the table to `shopmate:backfill-references`, add a row to the table above, and add a test.
5. Show it to people instead of the database id.

## Existing records

Nothing existing is changed. Old order numbers (`SM-XXXXXXXX`), application references (`SUP-XXXXXX`), database ids, product slugs, `tx_ref` and every Flutterwave identifier stay as they are. `php artisan shopmate:backfill-references` reports, and with `--apply --reason="…"` fills, records that have no reference, and registers every existing reference as issued. It needs `--confirm-production` in production, after a verified backup, and it writes one entry per table to the admin activity log. It has not been run on production.

Product slugs (`name-xxxxxx`) are URLs, not references, and are unchanged.

## Payments and checkout

- `payment_attempts.provider_transaction_id` and `orders.flw_transaction_id` are unique: one provider transaction belongs to one order. The migration adds the order index only when no duplicates exist, and otherwise logs a warning; the backfill command lists any duplicates for Finance.
- The redirect callback and the webhook usually arrive together. `FlutterwaveController::recordAttempt()` inserts the attempt or, if the other request won, updates the row it left. Settling the order itself is under a row lock and is idempotent.
- Checkout sends an `idempotency_key` (unique per buyer in `orders_buyer_idempotency_unique`). Sending the same checkout again returns the same order and payment link; the same key for a different purchase is refused. A failed payment start, or an unpaid order older than 30 minutes, frees its key.
