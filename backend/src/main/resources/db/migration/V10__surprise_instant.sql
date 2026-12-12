-- Surprise me now pairs people straight away from those who opted in, so the waiting line is gone.
drop table if exists surprise_queue;

alter table users add column surprise_opt_in boolean not null default false;

-- Every surprise a person started (used for the daily limit).
create table surprise_log (
    id         uuid primary key,
    user_id    uuid        not null references users (id) on delete cascade,
    partner_id uuid        not null references users (id) on delete cascade,
    created_at timestamptz not null default now()
);
create index idx_surprise_log_user on surprise_log (user_id, created_at);

-- Reports about a person. Reading them is up to the owner (Neon SQL editor: select * from reports).
create table reports (
    id          uuid primary key,
    reporter_id uuid        not null references users (id) on delete cascade,
    reported_id uuid        not null references users (id) on delete cascade,
    reason      varchar(30) not null,
    created_at  timestamptz not null default now()
);
create index idx_reports_reported on reports (reported_id);
