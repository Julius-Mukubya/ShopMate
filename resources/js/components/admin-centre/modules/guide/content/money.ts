import {
    example,
    flow,
    h,
    list,
    p,
    page,
    steps,
    table,
    tip,
    warn,
} from '../types';
import type { Chapter } from '../types';

export const moneyChapters: Chapter[] = [
    {
        id: 'money',
        part: 'Money',
        title: 'Money and finance',
        summary:
            'What was received, what is owed, refunds, payouts and checks.',
        topics: [
            page(
                'finance',
                'Financial Overview',
                'Financial Overview',
                [
                    p(
                        'Whose money is whose, read from the ledger. No money moves from this page.',
                    ),
                    table(
                        ['Figure', 'Meaning'],
                        ['Received', 'Online payments received.'],
                        ['Held in settlements', 'Earned but not yet released.'],
                        ['Platform earnings', 'Aire’s own charges.'],
                        [
                            'Owed to sellers and brokers',
                            'Released or earned amounts due to them.',
                        ],
                        ['Refunded', 'Money returned to customers.'],
                        [
                            'Paid out',
                            'Money already sent to sellers and brokers.',
                        ],
                        [
                            'Cash collected by suppliers',
                            'Cash on delivery. Aire does not hold it.',
                        ],
                        [
                            'Cash order commission / earnings on hold',
                            'Waiting for the cash-on-delivery policy to be approved.',
                        ],
                    ),
                ],
                'finance revenue totals owed',
            ),
            page(
                'transactions',
                'Transactions',
                'Transactions',
                [
                    p(
                        'Payments exactly as the provider (Flutterwave) reported them: reference, order, amount, status and time. Each provider transaction is recorded once.',
                    ),
                    tip(
                        'If a customer says they paid but the order is still waiting, look for their order in the Order column. The search box takes the payment reference or the provider’s transaction number, not the order number. No successful line means the provider has not confirmed the payment to us.',
                    ),
                ],
                'payments flutterwave mobile money card provider',
            ),
            page(
                'settlements',
                'Settlements',
                'Settlements',
                [
                    p(
                        'One per paid order: the split between supplier, broker and platform, and whether it is held or released.',
                    ),
                    flow(
                        'Releasing a settlement',
                        'Order paid: settlement created, held',
                        'Order delivered',
                        'Release days have passed',
                        'Finance chooses Release',
                        'Available for payout',
                    ),
                    warn(
                        'If “Days after delivery before a settlement may be released” is empty in Platform Settings, nothing can be released.',
                    ),
                    example(
                        'When can it be released?',
                        'Delivered on 1 March with a release period of 7 days: it can be released from about 8 March.',
                    ),
                ],
                'held release share split commission',
            ),
            page(
                'ledger',
                'Earnings Ledger',
                'Earnings Ledger',
                [
                    p(
                        'The permanent book of every share earned and refunded. Entries are never edited; a correction is a new entry.',
                    ),
                    example(
                        'A sale and its refund appear as two lines',
                        'Supplier +40,000 when paid. Later: Supplier −40,000 when refunded. The balance is zero and both facts remain.',
                    ),
                ],
                'book entries accounting history',
            ),
            page(
                'refunds',
                'Refunds',
                'Refunds',
                [
                    p(
                        'Finance decides refund requests and records them. **The money is sent by hand through the provider**, then its reference is entered here.',
                    ),
                    flow(
                        'A refund',
                        'Requested',
                        'Approved (choose who bears it) or rejected',
                        'Money sent through the provider',
                        'Provider reference recorded',
                        'Ledger updated and customer told',
                    ),
                    steps(
                        'Open the request and check the order and reason.',
                        '**Approve** and choose who bears the cost, or **Reject** with a reason.',
                        'Send the money in the provider’s dashboard.',
                        'Back here, choose **Record the provider refund** and enter the reference.',
                    ),
                    warn(
                        'Approving alone does not send money. A refund left at “approved, not yet returned” means the customer is still waiting.',
                    ),
                ],
                'money back return customer',
            ),
            page(
                'payouts',
                'Payouts',
                'Payouts',
                [
                    p('Requests from sellers and brokers to withdraw money.'),
                    list(
                        '**Record as paid** after you have sent the money.',
                        '**Put on hold** when something must be checked first.',
                    ),
                    warn(
                        'Payout requests stay off until “Allow payout requests” is switched on in Platform Settings.',
                    ),
                ],
                'withdraw pay sellers',
            ),
            page(
                'fees',
                'Fees and Commissions',
                'Fees and commissions',
                [
                    p(
                        'The **standard** platform charge and the highest markup a broker may add. Changes apply to **new orders only** and need a reason. To charge someone differently, or nothing, add a **Commission Rule** instead of changing the standard rate. Cash-order collection is also switched on here.',
                    ),
                    example(
                        'Changing the charge',
                        'Moving the platform charge from 5% to 6% changes orders placed from now on. Last month’s orders keep 5%.',
                    ),
                ],
                'commission rate percent markup cap',
            ),
            page(
                'commission',
                'Commission',
                'Commission dashboard',
                [
                    p(
                        'What Aire charged on confirmed orders, what was waived or discounted, and what shops still owe on cash orders. Group the table by supplier district, category, supplier or rule, and pick the period.',
                    ),
                    p(
                        '**Check a charge** tells you what a sale of a product would be charged and under which rule. It changes nothing.',
                    ),
                ],
                'commission dashboard waived collected owed by district',
            ),
            page(
                'commission-rules',
                'Commission Rules',
                'Commission rules and waivers',
                [
                    p(
                        'A rule can **waive**, **set**, **raise** or **lower** commission. Limit it by supplier, the district on the supplier’s approved application (a shop can’t edit it; older shops without one use their shop profile), category, product, broker or payment, alone or together, with a start and end date.',
                    ),
                    p(
                        '**The narrowest rule wins**: a product is narrowest, then supplier, broker, category, district and payment. A narrower condition outweighs all the wider ones together. Between equals a waiver wins, then the newest. With no matching rule the standard rate applies.',
                    ),
                    example(
                        'Two rules at once (made-up)',
                        'Waive all suppliers in Gulu, and charge 3% on Electronics. A Gulu electronics shop pays 3%, because a category is narrower than a district. To waive them too, add a waiver for district Gulu and category Electronics.',
                    ),
                    steps(
                        'Choose **New commission rule**.',
                        'Choose what it does, then what it applies to.',
                        'Set dates if it is temporary, and write why.',
                        'Check it with **Check a charge** on the Commission page.',
                    ),
                    warn(
                        'A rule’s terms are never edited. End it and add a new one. Orders already placed keep what they were charged.',
                    ),
                ],
                'waiver waive discount increase rate district category product supplier free launch',
            ),
            page(
                'commission-collection',
                'Commission Collection',
                'Collecting commission on cash orders',
                [
                    p(
                        'On a cash order the shop holds the money, so it owes Aire the commission. Online orders need nothing: it is kept automatically.',
                    ),
                    flow(
                        'A cash order',
                        'Cash recorded as collected',
                        'Commission falls due',
                        'Shop is told',
                        'Finance records payment or sets it off',
                        'Paid',
                    ),
                    table(
                        ['Setting (Fees and Commissions)', 'Effect'],
                        [
                            'Collect from (date)',
                            'Empty means off. Earlier orders are never charged.',
                        ],
                        ['Days to pay', '14 if empty.'],
                        [
                            'Stop cash orders when overdue by',
                            'Empty means warn only. Online payment still works.',
                        ],
                    ),
                    list(
                        '**Record a payment** pays the shop’s oldest debts first; a transaction number can be used once.',
                        '**Set off** takes it from the shop’s released online earnings.',
                        '**Waive** forgives one order (superadmin only).',
                    ),
                ],
                'collect cash on delivery owed overdue payment offset debt',
            ),
            page(
                'reconciliation',
                'Reconciliation',
                'Reconciliation',
                [
                    p(
                        'Automatic checks that payments, ledger, settlements and refunds agree. Nothing is corrected for you.',
                    ),
                    table(
                        ['Check', 'If it is not zero'],
                        [
                            'Paid orders with no ledger entries or settlement',
                            'A developer runs the reconcile command; recording needs a reason.',
                        ],
                        [
                            'Paid orders with no payment record',
                            'Compare with the provider’s statement.',
                        ],
                        [
                            'Settlements whose shares do not add up',
                            'Investigate before releasing.',
                        ],
                        [
                            'Refunds missing from the ledger',
                            'Each completed refund should reduce shares.',
                        ],
                        [
                            'Payment amount differs from the order',
                            'Check what the customer actually paid.',
                        ],
                    ),
                    h('Good habit'),
                    p(
                        'Look here weekly. “Records that disagree: 0” is the goal.',
                    ),
                ],
                'mismatch check audit books',
            ),
        ],
    },
];
