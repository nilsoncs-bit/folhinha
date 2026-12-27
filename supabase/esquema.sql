-- Cole tudo no SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
-- Em cada campo, null quer dizer "nunca editado". Nota apagada é gravada como 0.

create table if not exists public.dias (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date        date not null check (date >= '2027-01-01'),
  rating      smallint check (rating between 0 and 5),
  spotify_url text,
  bg_image    text,
  note        text,
  events      jsonb check (jsonb_typeof(events) = 'array'),
  updated_at  timestamptz not null default now(),
  primary key (user_id, date)
);

create index if not exists dias_por_mudanca on public.dias (user_id, updated_at);

-- A hora da mudança é sempre a do servidor, nunca a do aparelho.
create or replace function public.marcar_mudanca() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists dias_mudanca on public.dias;
create trigger dias_mudanca before insert or update on public.dias
  for each row execute function public.marcar_mudanca();

-- Cada pessoa só enxerga e altera os próprios dias. Sem login, nada.
alter table public.dias enable row level security;
revoke all on public.dias from anon, authenticated;
grant select, insert, update on public.dias to authenticated;

drop policy if exists "ler os meus" on public.dias;
create policy "ler os meus" on public.dias for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "criar os meus" on public.dias;
create policy "criar os meus" on public.dias for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "alterar os meus" on public.dias;
create policy "alterar os meus" on public.dias for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
