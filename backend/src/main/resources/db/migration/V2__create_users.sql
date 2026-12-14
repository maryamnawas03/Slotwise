-- One account per person. Owners and staff belong to exactly one business; customers to none.

create table users (
    id            uuid primary key default gen_random_uuid(),
    email         varchar(254) not null,
    name          varchar(80)  not null,
    password_hash varchar(100) not null,
    role          varchar(10)  not null,
    business_id   uuid references businesses (id) on delete cascade,
    -- Set for staff who appear on the calendar. The foreign key arrives with the staff table.
    staff_id      uuid,
    created_at    timestamptz  not null default now(),

    -- Emails are stored lower-case, so this also stops "A@x.com" next to "a@x.com".
    constraint users_email_key unique (email),
    constraint users_email_lower check (email = lower(email)),
    constraint users_role_values check (role in ('owner', 'staff', 'customer')),
    constraint users_business_matches_role check ((role = 'customer') = (business_id is null))
);

create index users_business_id_idx on users (business_id);
