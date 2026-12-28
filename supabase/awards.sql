-- ============================================================================
-- Memo Awards: eine Stimme pro Account und Kategorie
-- Im Supabase-Dashboard unter SQL Editor einfügen und auf "Run" klicken. Kann gefahrlos mehrmals ausgeführt werden.
-- Die Abstimmung endet am 3. Januar 2027 um 23:59 Uhr. Ende ändern (Beispiel): update public.award_jahre set ende = '2027-01-10 20:00 Europe/Berlin' where jahr = 2026;
-- ============================================================================
create table if not exists public.award_jahre (
  jahr integer primary key,
  ende timestamptz            -- leer = läuft ohne Ende
);
insert into public.award_jahre (jahr, ende) values (2026, '2027-01-03 23:59:59 Europe/Berlin')
  on conflict (jahr) do update set ende = coalesce(award_jahre.ende, excluded.ende);

create table if not exists public.award_stimmen (
  jahr      integer not null references public.award_jahre(jahr) on delete cascade,
  kategorie text not null check (kategorie ~ '^[a-z0-9-]{1,40}$'),
  id        uuid not null references public.profile(id) on delete cascade,
  wahl      text not null check (wahl ~ '^[a-z0-9-]{1,80}$'),
  zeit      timestamptz not null default now(),
  primary key (jahr, kategorie, id)
);
alter table public.award_jahre   enable row level security;
alter table public.award_stimmen enable row level security;
revoke all on public.award_jahre, public.award_stimmen from anon, authenticated;

-- Zwischenstand: Stimmen gibt es nur für Kategorien, in denen man selbst abgestimmt hat (nach dem Ende für alle)
create or replace function public.award_stand(p_jahr integer) returns jsonb
language sql security definer set search_path = public stable as $$
  with j as (select ende, (ende is null or now() < ende) as offen from public.award_jahre where jahr = p_jahr),
  meine as (select kategorie, wahl from public.award_stimmen where jahr = p_jahr and id = auth.uid()),
  z as (select kategorie, wahl, count(*) as n from public.award_stimmen
        where jahr = p_jahr and (not (select offen from j) or kategorie in (select kategorie from meine)) group by 1, 2)
  select jsonb_build_object(
    'jahr', p_jahr, 'ende', (select ende from j), 'offen', coalesce((select offen from j), false),
    'waehler', (select count(distinct id) from public.award_stimmen where jahr = p_jahr),
    'meine', coalesce((select jsonb_object_agg(kategorie, wahl) from meine), '{}'::jsonb),
    'stimmen', coalesce((select jsonb_object_agg(kategorie, s) from (select kategorie, jsonb_object_agg(wahl, n) as s from z group by kategorie) x), '{}'::jsonb))
$$;

create or replace function public.award_waehlen(p_jahr integer, p_kategorie text, p_wahl text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := public._ich();
begin
  if not exists (select 1 from public.profile where id = u) then raise exception 'kein_profil'; end if;
  if not exists (select 1 from public.award_jahre where jahr = p_jahr and (ende is null or now() < ende)) then raise exception 'award_zu'; end if;
  if (select count(*) from public.award_stimmen where jahr = p_jahr and id = u and kategorie <> p_kategorie) >= 20 then raise exception 'zu_viele'; end if;
  insert into public.award_stimmen (jahr, kategorie, id, wahl) values (p_jahr, p_kategorie, u, p_wahl)
    on conflict (jahr, kategorie, id) do update set wahl = excluded.wahl, zeit = now();
  return public.award_stand(p_jahr);
end $$;

revoke all on function public.award_stand(integer), public.award_waehlen(integer, text, text) from public, anon, authenticated;
grant execute on function public.award_stand(integer) to anon, authenticated;
grant execute on function public.award_waehlen(integer, text, text) to authenticated;
