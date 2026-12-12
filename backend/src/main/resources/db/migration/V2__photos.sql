create table photos (
    user_id      uuid primary key references users (id) on delete cascade,
    content_type varchar(100) not null,
    data         bytea        not null,
    updated_at   timestamptz  not null default now()
);

-- A live profile now needs a photo as well as a voice note, so existing profiles
-- go back to "incomplete" until their owner adds one.
update users set profile_complete = false;
