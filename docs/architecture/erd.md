# Entity relationship diagrams

Status: revised 4 December 2026. Diagrams use Mermaid, which GitHub renders.

Existing tables are drawn with their key columns only. Proposed tables carry `PROPOSED` in their first attribute so they stand out. Full column lists are in [database-schema.md](database-schema.md).

## 1. Accounts, onboarding and businesses (modules 1–4, 13)

```mermaid
erDiagram
    users ||--o| seller_profiles : "owns shop (supplier)"
    users ||--o| broker_profiles : "has profile (broker)"
    users ||--o{ supplier_applications : "applies"
    supplier_applications ||--o{ supplier_application_documents : "has"
    supplier_applications ||--o{ supplier_application_events : "history"
    users ||--o{ supplier_application_events : "acts"
    users ||--o{ user_addresses : "saves"
    users ||--o{ passkeys : "signs in with"
    users ||--o{ admin_actions : "performs (actor)"
    users ||--o{ admin_actions : "is subject of (target)"
    supplier_application_documents ||--o{ document_reviews : "checked"
    users ||--o{ shop_follows : "follows"
    seller_profiles ||--o{ shop_follows : "followed by"

    users {
        bigint id PK
        string role "customer|seller|broker|staff roles"
        bool can_sell "legacy"
        bool can_broker "legacy"
        timestamp suspended_at
        string suspension_reason
        timestamp closed_at "PROPOSED"
        timestamp anonymised_at "PROPOSED"
    }
    supplier_applications {
        bigint id PK
        string reference UK
        bigint user_id FK
        string kind "PROPOSED supplier|broker"
        string status
    }
    seller_profiles {
        bigint id PK
        bigint user_id UK
        string business_name
        bool is_accepting_brokers
    }
    broker_profiles {
        string _ "PROPOSED"
        bigint user_id UK
        string display_name
    }
    user_addresses {
        string _ "PROPOSED"
        bigint user_id FK
    }
    admin_actions {
        bigint id PK
        bigint actor_id FK "null for console"
        bigint target_user_id FK
        string action
        json details
        string subject_type "PROPOSED"
        bigint subject_id "PROPOSED"
        string reason "PROPOSED"
    }
    document_reviews {
        string _ "PROPOSED"
        bigint supplier_application_document_id FK
        string result
    }
```

## 2. Catalogue, partnerships and inventory

A broker listing points at the supplier's original product and the partnership that allows it. It never has stock of its own.

```mermaid
erDiagram
    users ||--o{ products : "supplier owns"
    categories ||--o{ categories : "parent of"
    categories ||--o{ products : "classifies"
    products ||--o{ product_images : "has"
    products ||--o{ product_variants : "has"
    products ||--o{ product_details : "has attributes"
    products ||--o{ stock_reservations : "held by"
    products ||--o{ inventory_movements : "stock history"
    product_variants ||--o{ inventory_movements : "stock history"
    products ||--o{ product_moderation_events : "review history"
    users ||--o{ broker_applications : "broker asks (partnership)"
    users ||--o{ broker_applications : "supplier decides"
    broker_applications ||--o{ broker_listings : "allows"
    products ||--o{ broker_listings : "resold as"
    users ||--o{ broker_listings : "broker lists"

    products {
        bigint id PK
        bigint seller_id FK
        string category "string today"
        bigint category_id "PROPOSED"
        int stock_quantity
        string status
    }
    categories {
        string _ "PROPOSED"
        bigint parent_id FK
        string slug UK
    }
    broker_applications {
        bigint id PK
        bigint broker_id FK
        bigint seller_id FK
        string status
    }
    broker_listings {
        bigint id PK
        bigint product_id FK
        bigint broker_application_id FK
        decimal markup_percent
        decimal listing_price
    }
    inventory_movements {
        string _ "PROPOSED"
        bigint product_id FK
        int change
        string reason
    }
    product_moderation_events {
        string _ "PROPOSED"
        bigint product_id FK
    }
```

## 3. Orders, payments and money

```mermaid
erDiagram
    users ||--o{ orders : "buys"
    users ||--o{ orders : "supplies"
    users ||--o{ orders : "brokers"
    products ||--o{ orders : "ordered"
    broker_listings ||--o{ orders : "sold through"
    orders ||--o| stock_reservations : "holds stock"
    orders ||--o{ order_events : "history"
    orders ||--o{ payment_attempts : "paid by"
    orders ||--o{ ledger_entries : "creates"
    orders ||--o{ refunds : "refunded by"
    orders ||--o| deliveries : "delivered by"
    deliveries ||--o{ delivery_events : "tracking"
    orders ||--o{ return_requests : "returned"
    users ||--o{ payouts : "requests"
    payouts ||--o{ payout_items : "pays"
    ledger_entries ||--o| payout_items : "paid in"
    users ||--o{ payout_accounts : "is paid to"
    refunds ||--o{ ledger_entries : "creates"

    orders {
        bigint id PK
        string order_number UK
        string tx_ref UK
        decimal gross_amount
        decimal platform_fee_amount
        decimal broker_earning_amount
        decimal seller_net_amount
        string status
        string payment_status
        string shop_name "PROPOSED snapshot"
        decimal base_unit_price "PROPOSED snapshot"
        decimal platform_fee_percent "PROPOSED snapshot"
    }
    payment_attempts {
        string _ "PROPOSED"
        bigint order_id FK
        string tx_ref UK
        string provider_transaction_id UK
    }
    ledger_entries {
        string _ "PROPOSED"
        string account_type
        bigint account_id
        decimal amount
        datetime available_at
    }
    payouts {
        bigint id PK
        bigint user_id FK
        decimal amount
        string status
    }
    payout_items {
        string _ "PROPOSED"
        bigint payout_id FK
        bigint ledger_entry_id UK
    }
    refunds {
        string _ "PROPOSED"
        bigint order_id FK
        decimal amount
    }
    deliveries {
        string _ "PROPOSED"
        bigint order_id UK
        string status
    }
```

## 4. Marketplace engagement

```mermaid
erDiagram
    users ||--o{ cart_items : "has"
    users ||--o{ wishlists : "saves"
    users ||--o{ product_reviews : "writes"
    products ||--o{ product_reviews : "reviewed"
    users ||--o{ sourcing_requests : "posts"
    sourcing_requests ||--o{ request_offers : "receives"
    users ||--o{ request_offers : "offers"
    request_offers ||--o| orders : "PROPOSED becomes"
    users ||--o{ campaigns : "supplier runs"
    campaigns }o--o{ products : "includes"
```

## 5. Communication, support and disputes

```mermaid
erDiagram
    conversations ||--o{ conversation_participants : "has"
    users ||--o{ conversation_participants : "takes part"
    conversations ||--o{ messages : "contains"
    users ||--o{ messages : "sends"
    orders ||--o{ conversations : "discussed in"
    users ||--o{ support_cases : "opens"
    support_cases ||--o{ support_case_replies : "PROPOSED"
    orders ||--o{ disputes : "PROPOSED"
    disputes ||--o{ dispute_evidence : "PROPOSED"
    disputes |o--o| refunds : "may lead to"
    users ||--o{ notifications : "receives"
    users ||--o{ notification_preferences : "PROPOSED"
    users ||--o{ store_messages : "existing flat messages"
```

## Delete rules for money and history

Today every foreign key from `orders`, `payouts`, `stock_reservations`, `seller_profiles` and supplier applications to `users` or `products` is `cascade`, so deleting a person or a product deletes paid orders. The proposal changes these to `restrict` and closes accounts instead of deleting them. See [data-protection.md](data-protection.md).

| From                                                       | To         | Today    | Proposed |
| ---------------------------------------------------------- | ---------- | -------- | -------- |
| `orders.buyer_id`, `orders.seller_id`                      | `users`    | cascade  | restrict |
| `orders.product_id`                                        | `products` | cascade  | restrict |
| `orders.broker_id`                                         | `users`    | set null | set null |
| `payouts.user_id`                                          | `users`    | cascade  | restrict |
| `stock_reservations.order_id`                              | `orders`   | cascade  | restrict |
| `products.seller_id`                                       | `users`    | cascade  | restrict |
| `seller_profiles.user_id`, `supplier_applications.user_id` | `users`    | cascade  | restrict |
| `admin_actions.actor_id`, `target_user_id`                 | `users`    | set null | set null |
