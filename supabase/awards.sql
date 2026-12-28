-- ============================================================================
-- Memo Awards: eine Stimme pro Account und Kategorie, bei Zitaten und Babachu-Karten bis zu 3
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
  primary key (jahr, kategorie, id, wahl)
);
-- Ältere Fassung (nur eine Stimme pro Kategorie) umstellen. Vorhandene Stimmen bleiben erhalten.
do $$ begin
  if (select count(*) from pg_constraint c cross join lateral unnest(c.conkey) where c.conrelid = 'public.award_stimmen'::regclass and c.contype = 'p') = 3 then
    alter table public.award_stimmen drop constraint award_stimmen_pkey;
    alter table public.award_stimmen add primary key (jahr, kategorie, id, wahl);
  end if;
end $$;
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
    'meine_alle', coalesce((select jsonb_object_agg(kategorie, w) from (select kategorie, jsonb_agg(wahl) as w from meine group by kategorie) y), '{}'::jsonb),
    'stimmen', coalesce((select jsonb_object_agg(kategorie, s) from (select kategorie, jsonb_object_agg(wahl, n) as s from z group by kategorie) x), '{}'::jsonb))
$$;

-- Eigene Auswahl in einer Kategorie komplett ersetzen (leere Liste = Stimme zurücknehmen)
create or replace function public.award_waehlen_mehrere(p_jahr integer, p_kategorie text, p_wahlen text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := public._ich(); w text[] := array(select distinct x from unnest(coalesce(p_wahlen, '{}')) x where x is not null);
begin
  if not exists (select 1 from public.profile where id = u) then raise exception 'kein_profil'; end if;
  if not exists (select 1 from public.award_jahre where jahr = p_jahr and (ende is null or now() < ende)) then raise exception 'award_zu'; end if;
  if cardinality(w) > (case when p_kategorie in ('zitat', 'karte') then 3 else 1 end) then raise exception 'zu_viele'; end if;
  perform pg_advisory_xact_lock(hashtext('award'), hashtext(u::text));   -- zwei Tabs gleichzeitig: nacheinander
  if (select count(distinct kategorie) from public.award_stimmen where jahr = p_jahr and id = u and kategorie <> p_kategorie) >= 30 then raise exception 'zu_viele'; end if;
  delete from public.award_stimmen where jahr = p_jahr and kategorie = p_kategorie and id = u and not (wahl = any(w));
  insert into public.award_stimmen (jahr, kategorie, id, wahl) select p_jahr, p_kategorie, u, x from unnest(w) x on conflict do nothing;
  return public.award_stand(p_jahr);
end $$;

create or replace function public.award_waehlen(p_jahr integer, p_kategorie text, p_wahl text) returns jsonb
language sql security definer set search_path = public as $$ select public.award_waehlen_mehrere(p_jahr, p_kategorie, array[p_wahl]) $$;

revoke all on function public.award_stand(integer), public.award_waehlen(integer, text, text), public.award_waehlen_mehrere(integer, text, text[]) from public, anon, authenticated;
grant execute on function public.award_stand(integer) to anon, authenticated;
grant execute on function public.award_waehlen(integer, text, text), public.award_waehlen_mehrere(integer, text, text[]) to authenticated;
