-- The people who take bookings, what they do, when they work and when they are away.

create table staff (
    id          uuid primary key default gen_random_uuid(),
    business_id uuid         not null references businesses (id) on delete cascade,
    name        varchar(80)  not null,
    title       varchar(60)  not null default '',
    created_at  timestamptz  not null default now(),
    updated_at  timestamptz  not null default now()
);

create index staff_business_id_idx on staff (business_id);

-- Which services each person does. A service nobody does is hidden from customers.
create table staff_services (
    staff_id   uuid not null references staff (id) on delete cascade,
    service_id uuid not null references services (id) on delete cascade,
    primary key (staff_id, service_id)
);

create index staff_services_service_id_idx on staff_services (service_id);

-- Weekly pattern. Several rows on one weekday model a split shift or a lunch break.
-- Times are wall-clock times in the business's time zone.
create table working_hours (
    staff_id   uuid     not null references staff (id) on delete cascade,
    weekday    smallint not null,
    start_time time     not null,
    end_time   time     not null,
    primary key (staff_id, weekday, start_time),

    constraint working_hours_weekday_range check (weekday between 1 and 7),
    constraint working_hours_end_after_start check (end_time > start_time)
);

create table time_off (
    id          uuid primary key default gen_random_uuid(),
    business_id uuid        not null references businesses (id) on delete cascade,
    staff_id    uuid        not null references staff (id) on delete cascade,
    starts_at   timestamptz not null,
    ends_at     timestamptz not null,
    reason      varchar(60) not null default '',
    created_at  timestamptz not null default now(),

    constraint time_off_ends_after_start check (ends_at > starts_at)
);

create index time_off_staff_id_idx on time_off (staff_id, starts_at);
create index time_off_business_id_idx on time_off (business_id);

alter table users
    add constraint users_staff_id_fkey foreign key (staff_id) references staff (id) on delete set null;
