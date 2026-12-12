-- Everyone now chooses interests, height, skin tone and what they are looking for.
alter table users add column height_cm integer;
alter table users add column skin_tone varchar(20);
alter table users add column intention varchar(30);
alter table users add column interests varchar(300);

-- Existing profiles must fill these in before they are shown again.
update users set profile_complete = false;
