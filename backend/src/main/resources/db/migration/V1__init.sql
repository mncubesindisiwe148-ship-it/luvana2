create table users (
    id                       uuid primary key,
    email                    varchar(254) not null unique,
    password_hash            varchar(100) not null,
    email_verified           boolean      not null default false,
    verification_code_hash   varchar(64),
    verification_expires_at  timestamptz,
    verification_attempts    int          not null default 0,
    verification_sent_at     timestamptz,
    first_name               varchar(50),
    birth_date               date,
    gender                   varchar(20),
    interested_in            varchar(20),
    city                     varchar(80),
    bio                      varchar(500),
    prompt_question          varchar(120),
    prompt_answer            varchar(300),
    profile_complete         boolean      not null default false,
    created_at               timestamptz  not null default now()
);

create index idx_users_discover on users (profile_complete, gender, interested_in);

create table voice_notes (
    user_id          uuid primary key references users (id) on delete cascade,
    content_type     varchar(100) not null,
    duration_seconds int          not null,
    data             bytea        not null,
    updated_at       timestamptz  not null default now()
);

create table swipes (
    id           uuid primary key,
    from_user_id uuid        not null references users (id) on delete cascade,
    to_user_id   uuid        not null references users (id) on delete cascade,
    liked        boolean     not null,
    created_at   timestamptz not null default now(),
    unique (from_user_id, to_user_id)
);

create index idx_swipes_to on swipes (to_user_id);

create table messages (
    id           uuid primary key,
    sender_id    uuid          not null references users (id) on delete cascade,
    recipient_id uuid          not null references users (id) on delete cascade,
    body         varchar(1000) not null,
    created_at   timestamptz   not null default now()
);

create index idx_messages_pair on messages (sender_id, recipient_id, created_at);
create index idx_messages_recipient on messages (recipient_id, created_at);
