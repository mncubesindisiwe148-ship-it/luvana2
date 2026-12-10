-- Photos that the adult-content check flagged. A profile with a flagged photo is hidden until it is replaced.
alter table photos add column flagged boolean not null default false;
