-- Bookings, and the rule that makes double booking impossible.

create extension if not exists btree_gist;

create table bookings (
    id                uuid primary key default gen_random_uuid(),
    business_id       uuid           not null references businesses (id) on delete cascade,
    -- No foreign keys on staff and service: history outlives them. The names, length and
    -- price are copied when booked, so later edits never rewrite what a customer agreed to.
    staff_id          uuid           not null,
    staff_name        varchar(80)    not null,
    service_id        uuid           not null,
    service_name      varchar(80)    not null,
    duration_min      integer        not null,
    price             numeric(10, 2) not null,
    starts_at         timestamptz    not null,
    ends_at           timestamptz    not null,
    status            varchar(10)    not null default 'confirmed',
    customer_name     varchar(80)    not null,
    customer_email    varchar(254)   not null,
    customer_phone    varchar(30)    not null default '',
    customer_user_id  uuid references users (id) on delete set null,
    -- SHA-256 of the manage link token. The token itself is only ever shown to the customer.
    manage_token_hash char(64)       not null,
    version           integer        not null default 0,
    created_at        timestamptz    not null default now(),
    updated_at        timestamptz    not null default now(),

    constraint bookings_ends_after_start check (ends_at > starts_at),
    constraint bookings_status_values check (status in ('confirmed', 'completed', 'no_show', 'cancelled')),
    -- The database itself refuses two active bookings for one person that overlap in time,
    -- even when both requests arrive in the same millisecond. Ranges are half-open, so a
    -- booking ending at 10:00 does not block one starting at 10:00.
    constraint bookings_no_overlap exclude using gist (
        staff_id with =,
        tstzrange(starts_at, ends_at, '[)') with &&
    ) where (status <> 'cancelled')
);

create index bookings_business_starts_idx on bookings (business_id, starts_at);
create index bookings_staff_starts_idx on bookings (staff_id, starts_at);
create index bookings_customer_user_id_idx on bookings (customer_user_id);
