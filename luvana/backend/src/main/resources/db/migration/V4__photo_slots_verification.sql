-- Up to 4 photos per user (slots 0-3). Existing photos become slot 0.
alter table photos add column slot integer not null default 0;
alter table photos drop constraint photos_pkey;
alter table photos add primary key (user_id, slot);
alter table photos add constraint photos_slot_range check (slot between 0 and 3);

-- Face-verified badge.
alter table users add column verified boolean not null default false;
