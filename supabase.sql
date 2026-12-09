-- Cole tudo isto no Supabase: SQL Editor -> New query -> Run.
-- Uma tabela só. Ninguém lê a tabela direto: o app só passa por duas funções que exigem o código da família.

create table if not exists public.items (
  family     text        not null,
  id         text        not null,
  kind       text        not null,
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (family, id)
);
create index if not exists items_family_updated on public.items (family, updated_at);
alter table public.items enable row level security; -- sem políticas = acesso direto bloqueado

create or replace function public.bebe_push(fam text, rows jsonb) returns void
language sql security definer set search_path = public as $$
  insert into items (family, id, kind, data, deleted, updated_at)
  select fam, r->>'id', r->>'kind', r->'data', coalesce((r->>'deleted')::boolean, false), clock_timestamp()
  from jsonb_array_elements(rows) r
  where length(fam) >= 20
  on conflict (family, id) do update
    set kind = excluded.kind, data = excluded.data, deleted = excluded.deleted, updated_at = clock_timestamp();
$$;

-- devolve 10 s a mais para trás, para não perder gravações que chegaram quase juntas
create or replace function public.bebe_pull(fam text, since timestamptz) returns setof items
language sql stable security definer set search_path = public as $$
  select * from items
  where family = fam and length(fam) >= 20 and updated_at > since - interval '10 seconds'
  order by updated_at;
$$;

revoke all on function public.bebe_push(text, jsonb), public.bebe_pull(text, timestamptz) from public;
grant execute on function public.bebe_push(text, jsonb), public.bebe_pull(text, timestamptz) to anon, authenticated;
