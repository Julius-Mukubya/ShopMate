# Permissions matrix

Status: revised 4 December 2026. See [README.md](README.md) for the labels.

## How access is enforced today

| Layer                                    | What it does                                                                                                                                                                       | Status   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `role:<roles>` middleware (`EnsureRole`) | The account's `role` must be one of the listed values. Staff workspaces, user-access routes, payouts.                                                                              | Existing |
| `capability:sell` / `capability:broker`  | The account must be a supplier or broker according to `User::businessRole()`. Supplier Centre and Broker Centre routes.                                                            | Existing |
| `SignOutSuspendedUsers`                  | Signs out suspended accounts on every request.                                                                                                                                     | Existing |
| `BusinessAccess` + `BusinessRoleService` | Whether a business-role change is allowed, and the only code that makes it.                                                                                                        | Existing |
| Ownership checks                         | Inside controllers today ("is this product mine?").                                                                                                                                | Existing |
| Policies                                 | `ProductPolicy`, `OrderPolicy`, `PartnershipPolicy`, `SupplierApplicationPolicy`, `PayoutPolicy`, `SupportCasePolicy`, `DisputePolicy`, shared by web and JSON controllers (D-24). | Proposed |

## Roles

| Role         | Who                                                   | Interface                                  |
| ------------ | ----------------------------------------------------- | ------------------------------------------ |
| `customer`   | Every shopper                                         | Marketplace, `/orders`                     |
| `seller`     | Approved supplier (also a customer)                   | Supplier Centre, `/seller/dashboard`       |
| `broker`     | Approved broker (also a customer)                     | Broker Centre, `/broker/dashboard`         |
| `operations` | Staff: verification, catalogue, campaigns             | Operations workspace, `/admin/operations`  |
| `support`    | Staff: support cases                                  | Support workspace, `/admin/support`        |
| `finance`    | Staff: payouts and money                              | Finance workspace, `/admin/finance`        |
| `superadmin` | Staff: everything, including settings and user access | **Super Admin Centre**, `/admin/dashboard` |

## Matrix

**Y** allowed · **Own** only records they own or take part in · **R** read only · **—** not allowed · † proposed, not built.

### Accounts and onboarding

| Action                                                    | Customer | Supplier | Broker | Operations | Support | Finance | Superadmin                                      |
| --------------------------------------------------------- | -------- | -------- | ------ | ---------- | ------- | ------- | ----------------------------------------------- |
| Edit own profile, password, two-factor                    | Y        | Y        | Y      | Y          | Y       | Y       | Y                                               |
| Delete own account                                        | Y        | Y        | Y      | Y          | Y       | Y       | Y                                               |
| … only when the account has no trade history †            | Y        | Y        | Y      | Y          | Y       | Y       | Y                                               |
| Close an account with history (anonymise, keep records) † | Own      | Own      | Own    | —          | —       | —       | Y                                               |
| Start or continue a supplier application                  | Y        | —        | —      | —          | —       | —       | —                                               |
| Start a broker application †                              | Y        | —        | —      | —          | —       | —       | —                                               |
| View applications and documents                           | Own      | Own      | Own    | Y          | —       | —       | Y                                               |
| Approve, reject, request changes                          | —        | —        | —      | Y          | —       | —       | Y                                               |
| Set required verification documents                       | —        | —        | —      | —          | —       | —       | Y                                               |
| View the people list                                      | —        | —        | —      | R          | —       | —       | Y                                               |
| Turn selling **back on** (approved application only)      | —        | —        | —      | —          | —       | —       | Y                                               |
| Turn selling off                                          | —        | —        | —      | —          | —       | —       | Y                                               |
| Turn broker access on                                     | —        | —        | —      | —          | —       | —       | — (console only until broker onboarding)        |
| Turn broker access off                                    | —        | —        | —      | —          | —       | —       | Y                                               |
| Move an account between customer and staff                | —        | —        | —      | —          | —       | —       | Y (not suppliers, brokers or other superadmins) |
| Suspend or lift a suspension, with a reason               | —        | —        | —      | —          | —       | —       | Y (not themselves or other superadmins)         |
| View the access activity log                              | —        | —        | —      | —          | —       | —       | Y                                               |

### Catalogue, partnerships and marketing

| Action                                   | Customer | Supplier | Broker | Operations | Support | Finance | Superadmin |
| ---------------------------------------- | -------- | -------- | ------ | ---------- | ------- | ------- | ---------- |
| Browse published products and shops      | Y        | Y        | Y      | Y          | Y       | Y       | Y          |
| Create, edit, archive products           | —        | Own      | —      | —          | —       | —       | —          |
| Delete a product with history            | —        | —        | —      | —          | —       | —       | — †        |
| Approve or reject products and campaigns | —        | —        | —      | Y          | —       | —       | Y          |
| Ask a supplier for a partnership         | —        | —        | Y      | —          | —       | —       | —          |
| Approve, reject, revoke a partnership    | —        | Own      | —      | R †        | —       | —       | R †        |
| Create and pause broker listings         | —        | —        | Own    | —          | —       | —       | —          |
| Suspend a broker listing †               | —        | —        | —      | Y          | —       | —       | Y          |
| Create campaigns                         | —        | Own      | —      | —          | —       | —       | —          |
| Manage categories and attributes †       | —        | —        | —      | Y          | —       | —       | Y          |
| Manage banners and featured listings †   | —        | —        | —      | Y          | —       | —       | Y          |
| Report content †                         | Y        | Y        | Y      | —          | —       | —       | —          |
| Hide, restore or remove content †        | —        | —        | —      | Y          | Y       | —       | Y          |
| Send announcements †                     | —        | —        | —      | —          | —       | —       | Y          |

### Orders, delivery, payments and money

| Action                                     | Customer     | Supplier     | Broker                              | Operations | Support | Finance    | Superadmin |
| ------------------------------------------ | ------------ | ------------ | ----------------------------------- | ---------- | ------- | ---------- | ---------- |
| Place and pay for orders                   | Y            | Y            | Y                                   | —          | —       | —          | —          |
| View orders                                | Own (bought) | Own (sold)   | Own (brokered, no customer contact) | Y          | Y       | Y          | Y          |
| Move order status                          | —            | Own          | —                                   | —          | —       | —          | — †        |
| Record delivery details and proof †        | —            | Own          | —                                   | R          | R       | —          | Y          |
| Request a return or open a dispute †       | Own          | Own          | —                                   | —          | —       | —          | —          |
| Decide disputes †                          | —            | —            | —                                   | —          | Y       | —          | Y          |
| Approve refunds †                          | —            | —            | —                                   | —          | —       | Y          | Y          |
| View own earnings and ledger †             | —            | Own          | Own                                 | —          | —       | —          | —          |
| Request a payout                           | —            | Own (paused) | Own (paused)                        | —          | —       | —          | —          |
| Approve a payout                           | —            | —            | —                                   | —          | —       | Y (paused) | Y (paused) |
| Hold a payout                              | —            | —            | —                                   | —          | —       | Y          | Y          |
| View ledger, settlements, reconciliation † | —            | —            | —                                   | —          | —       | Y          | Y          |
| Change platform fee, markup cap, settings  | —            | —            | —                                   | —          | —       | —          | Y          |

### Communication, support and audit

| Action                    | Customer | Supplier | Broker | Operations | Support | Finance | Superadmin |
| ------------------------- | -------- | -------- | ------ | ---------- | ------- | ------- | ---------- |
| Message another account   | Y        | Y        | Y      | —          | —       | —       | —          |
| Open a support case       | Y        | Y        | Y      | —          | —       | —       | —          |
| Work support cases        | —        | —        | —      | —          | Y       | —       | Y          |
| Read in-app notifications | Own      | Own      | Own    | Own        | Own     | Own     | Own        |
| Read the full audit log † | —        | —        | —      | —          | —       | —       | Y          |

## Ownership rules (always checked on the server)

| Record                         | Owner check                                                                                                                 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Product, variant, image        | `products.seller_id = user.id`                                                                                              |
| Campaign                       | `campaigns.seller_id = user.id`                                                                                             |
| Partnership                    | Supplier side `seller_id = user.id`; broker side `broker_id = user.id`                                                      |
| Broker listing                 | `broker_id = user.id`                                                                                                       |
| Order                          | Customer `buyer_id`; supplier `seller_id`; broker `broker_id`. A broker sees the buyer's name only, never address or phone. |
| Supplier application, document | `user_id = user.id`, or operations and superadmin staff                                                                     |
| Cart, wishlist, address        | `user_id = user.id`                                                                                                         |
| Payout                         | `user_id = user.id`                                                                                                         |
| Support case                   | `user_id = user.id`, or support and superadmin staff                                                                        |
| User access changes            | Superadmin only, never on their own account or another superadmin                                                           |

## Open questions (D-22)

- Should operations see orders in full, or only what verification and moderation need?
- Should finance see customer names and addresses, or only amounts and references? Recommended: amounts and references only.
- Should support be able to hide content, or only report it to operations?
