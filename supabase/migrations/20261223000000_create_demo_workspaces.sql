begin;

create table public.sahi_demo_workspaces (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  revision integer not null default 0 check (revision >= 0),
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and octet_length(snapshot::text) <= 1048576
  )
);

alter table public.sahi_demo_workspaces enable row level security;

revoke all on table public.sahi_demo_workspaces from public, anon, authenticated;
grant select, insert (owner_id, snapshot), update (revision, snapshot)
  on table public.sahi_demo_workspaces to authenticated;

create policy "Anonymous sessions own their demo workspace"
  on public.sahi_demo_workspaces
  for all
  to authenticated
  using (
    owner_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') = 'true'
  )
  with check (
    owner_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous') = 'true'
  );

commit;
