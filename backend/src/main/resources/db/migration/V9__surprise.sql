-- "Surprise me": people waiting to be paired with a stranger, and who they were paired with.
create table surprise_queue (
    user_id      uuid primary key references users (id) on delete cascade,
    joined_at    timestamptz not null default now(),
    matched_with uuid references users (id) on delete cascade
);
