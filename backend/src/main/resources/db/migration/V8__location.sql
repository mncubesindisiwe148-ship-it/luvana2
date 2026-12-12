-- Approximate position (rounded to about 1 km), used only to work out how far apart two people are.
alter table users add column latitude double precision;
alter table users add column longitude double precision;
