-- Notifications du site de Freddy : à coller une seule fois dans Supabase (SQL Editor), puis « Run ».
-- Peut être relancé sans risque : rien n'est effacé.

-- Clés qui signent les notifications (créées toutes seules à l'ouverture de l'administration)
create table if not exists public.notif_cles (
  id int primary key default 1 check (id = 1),
  publique text not null,
  privee text not null
);

-- Appareils abonnés
create table if not exists public.notif_abonnes (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  cree_le timestamptz not null default now()
);

-- Seul un compte connecté à l'administration peut lire ces tables
alter table public.notif_cles enable row level security;
alter table public.notif_abonnes enable row level security;
revoke all on public.notif_cles, public.notif_abonnes from anon, authenticated;
grant select, insert on public.notif_cles to authenticated;
grant select, delete on public.notif_abonnes to authenticated;

drop policy if exists "admin lit les cles" on public.notif_cles;
create policy "admin lit les cles" on public.notif_cles for select to authenticated using (true);
drop policy if exists "admin cree les cles" on public.notif_cles;
create policy "admin cree les cles" on public.notif_cles for insert to authenticated with check (true);
drop policy if exists "admin lit les abonnes" on public.notif_abonnes;
create policy "admin lit les abonnes" on public.notif_abonnes for select to authenticated using (true);
drop policy if exists "admin retire les abonnes" on public.notif_abonnes;
create policy "admin retire les abonnes" on public.notif_abonnes for delete to authenticated using (true);

-- Les visiteurs passent uniquement par ces trois fonctions
create or replace function public.notif_cle_publique() returns text
language sql stable security definer set search_path = '' as $$
  select publique from public.notif_cles where id = 1;
$$;

create or replace function public.notif_abonner(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_endpoint is null or length(p_endpoint) > 1000
    or p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
    or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{80,100}$'
    or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{16,40}$' then
    raise exception 'Abonnement invalide';
  end if;
  if (select count(*) from public.notif_abonnes) >= 500
    and not exists (select 1 from public.notif_abonnes where endpoint = p_endpoint) then
    raise exception 'Trop d''abonnements';
  end if;
  insert into public.notif_abonnes (endpoint, p256dh, auth) values (p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

create or replace function public.notif_desabonner(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.notif_abonnes where endpoint = p_endpoint;
$$;

revoke all on function public.notif_cle_publique(), public.notif_abonner(text, text, text), public.notif_desabonner(text) from public;
grant execute on function public.notif_cle_publique(), public.notif_abonner(text, text, text), public.notif_desabonner(text) to anon, authenticated;
