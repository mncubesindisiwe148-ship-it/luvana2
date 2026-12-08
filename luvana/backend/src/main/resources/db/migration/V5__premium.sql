-- Luvana Premium: unlimited likes while premium_until is in the future.
alter table users add column premium_until timestamptz;

create table payments (
    id            uuid primary key,
    user_id       uuid not null references users (id) on delete cascade,
    amount_cents  integer not null,
    status        varchar(20) not null,
    pf_payment_id varchar(64),
    created_at    timestamptz not null default now(),
    paid_at       timestamptz
);
create index idx_payments_user on payments (user_id);

-- Speeds up "how many likes did I send today".
create index idx_swipes_from_created on swipes (from_user_id, created_at);
