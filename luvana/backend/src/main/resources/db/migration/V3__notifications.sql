-- "Seen" markers for the Likes and Matches badges, and read receipts for chat messages.
alter table users add column likes_seen_at   timestamptz not null default now();
alter table users add column matches_seen_at timestamptz not null default now();

alter table messages add column read_at timestamptz;
-- Everything that already exists counts as read, so nobody opens the app to a huge badge.
update messages set read_at = created_at;

create index idx_messages_unread on messages (recipient_id) where read_at is null;
