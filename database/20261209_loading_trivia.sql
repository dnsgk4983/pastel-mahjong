begin;

create table if not exists public.loading_trivia (
    id bigint generated always as identity primary key,
    member_name text not null check (char_length(btrim(member_name)) between 1 and 32),
    body text not null check (char_length(btrim(body)) between 1 and 90),
    created_at timestamptz not null default now(),
    unique (member_name, body)
);

alter table public.loading_trivia enable row level security;
revoke all on public.loading_trivia from public, anon, authenticated;
grant select, insert on public.loading_trivia to service_role;
grant usage on sequence public.loading_trivia_id_seq to service_role;

commit;
