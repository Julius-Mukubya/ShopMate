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

export const contentChapters: Chapter[] = [
    {
        id: 'marketing',
        part: 'Content, messages and platform',
        title: 'Marketing and content',
        summary: 'Campaigns, the homepage, moderation and reviews.',
        topics: [
            page(
                'campaigns',
                'Campaigns and Promotions',
                'Campaigns and promotions',
                [
                    p(
                        'Suppliers create promotions from their dashboard. Each is reviewed before it runs.',
                    ),
                    flow(
                        'A campaign',
                        'Supplier creates it',
                        'Waiting for review',
                        'Approved or rejected',
                        'Starts on its date',
                        'Ends on its date',
                    ),
                    p(
                        'Open one to see its products and prices, then **Approve** or **Reject** with a reason. Check the discount is real against the normal price.',
                    ),
                ],
                'promotion discount sale offers',
            ),
            page(
                'homepage',
                'Homepage Management',
                'Homepage Management',
                [
                    p(
                        'What shoppers see first: the large sliding banner, featured products and shops, and featured campaigns.',
                    ),
                    steps(
                        'Add a banner: a **custom** one (heading, text, button, theme) or a finished **picture**.',
                        'Set the link, and start and end dates if it is temporary.',
                        'Check the preview for computer and phone.',
                        'Turn it on and use **Move earlier / later** to order it.',
                    ),
                    warn(
                        'The two small “promotional banner” places are not shown on the homepage now. Use the main banner.',
                    ),
                    tip(
                        'For a picture banner keep words near the middle: wide screens trim the top and bottom. With no banner at all, the homepage shows its built-in one.',
                    ),
                ],
                'banner carousel hero featured slider',
            ),
            page(
                'moderation',
                'Content Moderation',
                'Content Moderation',
                [
                    p(
                        'Open reports about products, reviews, shops and other content. Closed ones are found under Reported Issues.',
                    ),
                    steps(
                        '**Start reviewing** so the reporter knows it is being looked at.',
                        'Open what was reported and the evidence.',
                        'Add an **internal note** (staff only) for anything private.',
                        '**Mark as dealt with** or **Dismiss**. The reason you write is sent to the reporter.',
                        'For a bad review, **Hide the review**. The reason is sent to its author.',
                    ),
                ],
                'report abuse counterfeit flag',
            ),
            page(
                'reviews',
                'Reviews and Ratings',
                'Reviews and ratings',
                [
                    p(
                        'Product reviews. Only a buyer with a delivered order can write one, and each has one review per product, which they may edit.',
                    ),
                    list(
                        '**Hide** removes a review from the shop and from the average; **Show again** restores it.',
                        'Both are recorded and the author is told.',
                        'A hidden review cannot be edited by its author.',
                    ),
                    example(
                        'How an average changes',
                        'Ratings 5, 5, 4 and 1 average 3.8. If the 1 is abusive and hidden, the average of the other three is 4.7.',
                    ),
                    warn('Hide abuse and spam, not honest bad opinions.'),
                ],
                'stars rating verified hide',
            ),
        ],
    },
    {
        id: 'messages',
        part: 'Content, messages and platform',
        title: 'Messages and support',
        summary: 'Notifications, announcements, tickets and reported issues.',
        topics: [
            page(
                'notifications',
                'Notifications',
                'Notifications',
                [
                    p(
                        'Your own in-app notices. Open one and mark it as read. **No email or SMS is sent** by Aire.',
                    ),
                    p(
                        'Users get in-app notices and, if they turn it on, browser notifications on their device. Notices about orders, payments, disputes, applications and support cannot be switched off in the app.',
                    ),
                    tip(
                        'Browser notifications need the server’s push keys to be set. On iPhone they work only for Aire added to the Home Screen.',
                    ),
                ],
                'push bell alerts',
            ),
            page(
                'announcements',
                'Announcements',
                'Announcements',
                [
                    p(
                        'Messages to chosen groups: everyone, customers, suppliers, brokers or staff teams. They appear as cards until opened, and each person is told once.',
                    ),
                    flow(
                        'An announcement',
                        'Draft',
                        'Publish (or schedule a start)',
                        'Showing',
                        'Expires or is archived',
                    ),
                    steps(
                        'Choose **New announcement**; write a short title and message.',
                        'Tick who it is for.',
                        'Optionally set start and end times (Uganda time) and a link.',
                        'Save the draft, open it, and **Publish**.',
                    ),
                    example(
                        'Holiday notice',
                        'Title “Holiday delivery times”, for Customers and Brokers, ending 2 January so it disappears by itself.',
                    ),
                ],
                'broadcast news message users schedule',
            ),
            page(
                'support',
                'Support Tickets',
                'Support Tickets',
                [
                    p(
                        'Questions and problems from users, with replies, internal notes and attachments.',
                    ),
                    flow(
                        'A ticket',
                        'Open',
                        'In progress',
                        'Awaiting customer',
                        'Resolved',
                        'Closed',
                    ),
                    table(
                        ['Action', 'Who sees it'],
                        ['Reply', 'The customer sees it and is notified.'],
                        [
                            'Internal note',
                            'Staff only. The customer never sees it.',
                        ],
                        ['Change status', 'The customer is told.'],
                        ['Assign / Take this ticket', 'Gives it an owner.'],
                    ),
                    p(
                        '**Overdue** means the answer-due time passed without a staff reply. A customer’s reply restarts the clock and reopens a resolved ticket.',
                    ),
                ],
                'help complaint ticket reply overdue',
            ),
            page(
                'reported',
                'Reported Issues',
                'Reported Issues',
                [
                    p(
                        'Everything users reported: broken pages, wrong information, technical errors, suspicious activity and misuse, as well as content reports. These are kept separate from support tickets.',
                    ),
                    flow(
                        'A report',
                        'New',
                        'Being reviewed',
                        'Dealt with or dismissed',
                    ),
                    p(
                        'Assign it to a colleague, keep private notes, and record the outcome. The **resolution is shown to the reporter**; notes and assignments are not.',
                    ),
                ],
                'bug problem fraud report',
            ),
        ],
    },
    {
        id: 'platform',
        part: 'Content, messages and platform',
        title: 'Platform, staff and safety',
        summary: 'Administrators, permissions, audit, health and settings.',
        topics: [
            page(
                'admins',
                'Administrators',
                'Administrators',
                [
                    p(
                        'The staff accounts and their roles. A role is changed from that person’s account actions, by a superadmin.',
                    ),
                    tip(
                        'Give each person the smallest role that lets them do their job.',
                    ),
                ],
                'staff team invite',
            ),
            page(
                'roles',
                'Roles and Permissions',
                'Roles and permissions',
                [
                    p(
                        'What each role may open, read from the same rules the server enforces, with how many accounts hold each role and any accounts whose roles conflict.',
                    ),
                ],
                'access rights permission',
            ),
            page(
                'audit',
                'Audit Logs',
                'Audit Logs',
                [
                    p(
                        'Who did what, when and why: every staff action with the account affected and the reason given.',
                    ),
                    example(
                        'Who paused that shop?',
                        'Search the shop owner’s name. The line shows the staff member, the time and the reason.',
                    ),
                ],
                'history accountability who did',
            ),
            page(
                'health',
                'System Health',
                'System Health',
                [
                    p(
                        'Read-only checks on records, protections and policies that are still open. “Need attention” counts the ones to look at.',
                    ),
                    table(
                        ['Example check', 'What to do'],
                        [
                            'Migrations not yet run',
                            'Ask the developer; an update is incomplete.',
                        ],
                        [
                            'Failed background jobs',
                            'Ask the developer to look; some notices or exports may not have run.',
                        ],
                        [
                            'Settlement release period not set',
                            'Agree a number and set it in Platform Settings.',
                        ],
                        [
                            'Payouts paused',
                            'Expected until the payout policy is approved.',
                        ],
                    ),
                ],
                'status errors jobs queue',
            ),
            page(
                'settings',
                'Platform Settings',
                'Platform Settings',
                [
                    p(
                        'How the marketplace is set up. Every change needs a reason and is logged.',
                    ),
                    table(
                        ['Setting', 'What it controls'],
                        [
                            'Platform charge (%)',
                            'The standard share of each new sale, unless a commission rule says otherwise.',
                        ],
                        [
                            'Collect cash-order commission from',
                            'Empty means off.',
                        ],
                        ['Days to pay commission', '14 if empty.'],
                        [
                            'Stop cash orders when commission is overdue',
                            'Empty means warn only.',
                        ],
                        [
                            'Highest broker markup (%)',
                            'The most a broker may add.',
                        ],
                        [
                            'Brokers per product (usual and highest)',
                            'How many brokers may sell one product.',
                        ],
                        [
                            'Days after delivery before release',
                            'Empty means settlements cannot be released.',
                        ],
                        [
                            'Allow payout requests / Smallest payout',
                            'Whether and from what amount sellers can withdraw.',
                        ],
                        ['Payout schedule shown to sellers', 'Text only.'],
                        ['Support email', 'Shown to people who need help.'],
                        [
                            'Product request limits',
                            'Expiry days, renewals, daily limit, photo limits.',
                        ],
                        [
                            'Retention periods',
                            'Records past them are only counted; nothing is deleted automatically.',
                        ],
                    ),
                    warn(
                        'Settings without a value keep the safe behaviour: the action is refused until you decide.',
                    ),
                ],
                'configuration setup policy',
            ),
            page(
                'account',
                'My account',
                'My account',
                [
                    p('Your own profile and safety.'),
                    list(
                        '**Profile**: your name and contact details.',
                        '**Password and security**: change password, two-step sign-in, passkeys, active sessions.',
                        '**Notifications and display**: what you are told and how the screen looks.',
                    ),
                    h('Recommended'),
                    p(
                        'Turn on two-step sign-in. A superadmin account can do everything.',
                    ),
                ],
                'password two factor passkey profile',
            ),
        ],
    },
];
