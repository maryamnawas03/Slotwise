-- Businesses and the services they offer. Column limits mirror the frontend contract
-- (frontend/src/api/contract.ts), so the API and the forms reject the same input.

create table businesses (
    id                        uuid primary key default gen_random_uuid(),
    slug                      varchar(60)  not null,
    name                      varchar(80)  not null,
    tagline                   varchar(120) not null default '',
    address                   varchar(160) not null default '',
    phone                     varchar(30)  not null default '',
    time_zone                 varchar(64)  not null,
    currency                  char(3)      not null,
    slot_step_min             integer      not null default 15,
    cancellation_notice_hours integer      not null default 24,
    created_at                timestamptz  not null default now(),
    updated_at                timestamptz  not null default now(),

    constraint businesses_slug_key unique (slug),
    constraint businesses_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    constraint businesses_currency_format check (currency ~ '^[A-Z]{3}$'),
    constraint businesses_slot_step_positive check (slot_step_min > 0),
    constraint businesses_notice_range check (cancellation_notice_hours between 0 and 168)
);

create table services (
    id           uuid primary key default gen_random_uuid(),
    business_id  uuid          not null references businesses (id) on delete cascade,
    name         varchar(80)   not null,
    description  varchar(140)  not null default '',
    duration_min integer       not null,
    -- Major units of the business currency, as in the frontend.
    price        numeric(10, 2) not null default 0,
    created_at   timestamptz   not null default now(),
    updated_at   timestamptz   not null default now(),

    constraint services_duration_range check (duration_min between 5 and 480),
    constraint services_price_range check (price between 0 and 10000000)
);

create index services_business_id_idx on services (business_id);
