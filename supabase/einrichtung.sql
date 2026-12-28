-- ============================================================================
-- Babachu38 – Accounts (Supabase)
-- Einmal komplett im Supabase-Dashboard unter "SQL Editor" einfügen und "Run".
-- Kann gefahrlos noch einmal ausgeführt werden (z. B. nach einem Update).
--
-- Sicherheit: Alle Tabellen haben Row Level Security an und KEINE Policies.
-- Niemand kann sie direkt lesen oder schreiben – nur über die Funktionen unten,
-- die selbst prüfen, wer angemeldet ist (auth.uid()).
-- ============================================================================

-- ----- Tabellen -----
create table if not exists public.profile (
  id           uuid primary key references auth.users on delete cascade,
  name         text not null check (name ~ '^[A-Za-z0-9ÄÖÜäöüß_.-]{3,20}$'),
  name_klein   text generated always as (lower(name)) stored unique,
  freundcode   text check (freundcode ~ '^[A-Z0-9]{8}$'),
  bild         jsonb check (bild is null or octet_length(bild::text) < 2000),
  daten        jsonb not null default '{}'::jsonb check (octet_length(daten::text) < 30000),
  sichtbar     boolean not null default true,
  erstellt     timestamptz not null default now(),
  aktualisiert timestamptz not null default now()
);

create table if not exists public.spielstaende (
  id           uuid primary key references auth.users on delete cascade,
  daten        jsonb not null check (octet_length(daten::text) < 3000000),
  version      bigint not null default 1,
  geraet       text,
  aktualisiert timestamptz not null default now()
);

create table if not exists public.wertungen (
  id          uuid not null references auth.users on delete cascade,
  spiel       text not null check (spiel in ('schach', 'duell')),
  elo         integer not null default 1000,
  siege       integer not null default 0,
  remis       integer not null default 0,
  niederlagen integer not null default 0,
  primary key (id, spiel)
);

-- Jede Seite meldet ihr Ergebnis. Gewertet wird erst, wenn beide dasselbe melden.
create table if not exists public.meldungen (
  pid    text not null,
  von    uuid not null references auth.users on delete cascade,
  gegner uuid not null references auth.users on delete cascade,
  spiel  text not null,
  punkte numeric(2,1) not null,
  zeit   timestamptz not null default now(),
  primary key (pid, von)
);

create table if not exists public.partien (
  pid      text primary key,
  spiel    text not null,
  a        uuid references auth.users on delete set null,
  b        uuid references auth.users on delete set null,
  punkte_a numeric(2,1),
  elo_a    integer,   -- Elo-Änderung für a (b bekommt das Gegenteil)
  status   text not null,   -- gewertet | ungewertet | streit
  zeit     timestamptz not null default now()
);
create index if not exists partien_paar on public.partien (a, b, zeit);

-- Song-Quiz: bester Punktestand pro Artist (vom Spieler selbst gemeldet, höchstens 10 × 1000 Punkte)
create table if not exists public.song_rekorde (
  id     uuid not null references auth.users on delete cascade,
  artist text not null check (artist ~ '^[a-z0-9]{1,30}$'),
  punkte integer not null check (punkte between 1 and 10000),
  zeit   timestamptz not null default now(),
  primary key (id, artist)
);
create index if not exists song_rekorde_artist on public.song_rekorde (artist, punkte desc);

-- Gemeinschaftsziel: alle füttern zusammen die Katze (pro Woche, deutsche Zeit)
create table if not exists public.gemeinschaft (
  woche   text not null,
  id      uuid not null references auth.users on delete cascade,
  staub   integer not null default 0 check (staub between 0 and 100000),
  belohnt boolean not null default false,
  zeit    timestamptz not null default now(),
  primary key (woche, id)
);

alter table public.song_rekorde enable row level security;
alter table public.gemeinschaft enable row level security;
alter table public.profile      enable row level security;
alter table public.spielstaende enable row level security;
alter table public.wertungen    enable row level security;
alter table public.meldungen    enable row level security;
alter table public.partien      enable row level security;
revoke all on public.profile, public.spielstaende, public.wertungen, public.meldungen, public.partien, public.song_rekorde, public.gemeinschaft from anon, authenticated;

-- ----- Hilfen -----
create or replace function public._ich() returns uuid language plpgsql stable as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'nicht_angemeldet'; end if;
  return u;
end $$;

create or replace function public._profil_json(p public.profile) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'name', p.name, 'bild', p.bild, 'freundcode', p.freundcode, 'daten', p.daten, 'sichtbar', p.sichtbar,
    'seit', p.erstellt, 'aktualisiert', p.aktualisiert,
    'wertungen', coalesce((select jsonb_object_agg(w.spiel, jsonb_build_object('elo', w.elo, 'siege', w.siege, 'remis', w.remis, 'niederlagen', w.niederlagen))
                           from public.wertungen w where w.id = p.id), '{}'::jsonb))
$$;

-- ----- Eigenes Konto -----
create or replace function public.konto_ich() returns jsonb
language plpgsql security definer set search_path = public stable as $$
declare p public.profile;
begin
  select * into p from public.profile where id = public._ich();
  if not found then return null; end if;
  return public._profil_json(p);
end $$;

create or replace function public.profil_anlegen(p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := public._ich(); p public.profile;
begin
  p_name := btrim(coalesce(p_name, ''));
  if p_name !~ '^[A-Za-z0-9ÄÖÜäöüß_.-]{3,20}$' then raise exception 'name_ungueltig'; end if;
  if exists (select 1 from public.profile where name_klein = lower(p_name) and id <> u) then raise exception 'name_vergeben'; end if;
  insert into public.profile (id, name) values (u, p_name)
    on conflict (id) do update set name = excluded.name, aktualisiert = now()
    returning * into p;
  return public._profil_json(p);
exception when unique_violation then raise exception 'name_vergeben';
end $$;

create or replace function public.profil_speichern(p_daten jsonb, p_bild jsonb, p_freundcode text, p_sichtbar boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(coalesce(p_daten, '{}'::jsonb)) <> 'object' then raise exception 'daten_ungueltig'; end if;
  update public.profile set
    daten = coalesce(p_daten, daten),
    bild = case when jsonb_typeof(p_bild) = 'object' then p_bild else null end,
    freundcode = case when p_freundcode ~ '^[A-Z0-9]{8}$' then p_freundcode else freundcode end,
    sichtbar = coalesce(p_sichtbar, sichtbar),
    aktualisiert = now()
  where id = public._ich();
  return found;
end $$;

-- ----- Spielstand -----
create or replace function public.stand_laden() returns jsonb
language plpgsql security definer set search_path = public stable as $$
declare s public.spielstaende;
begin
  select * into s from public.spielstaende where id = public._ich();
  if not found then return null; end if;
  return jsonb_build_object('daten', s.daten, 'version', s.version, 'geraet', s.geraet, 'aktualisiert', s.aktualisiert);
end $$;

-- p_version = die Version, auf der dieser Browser aufbaut (0 = noch keine).
-- Hat ein anderes Gerät inzwischen gespeichert, wird nichts überschrieben (außer p_erzwingen).
create or replace function public.stand_speichern(p_daten jsonb, p_version bigint, p_geraet text, p_erzwingen boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := public._ich(); alt bigint; neu bigint;
begin
  if jsonb_typeof(p_daten) <> 'object' then raise exception 'daten_ungueltig'; end if;
  select version into alt from public.spielstaende where id = u for update;
  if not found then
    insert into public.spielstaende (id, daten, geraet) values (u, p_daten, left(p_geraet, 60)) returning version into neu;
    return jsonb_build_object('ok', true, 'version', neu);
  end if;
  if alt <> coalesce(p_version, 0) and not coalesce(p_erzwingen, false) then
    return jsonb_build_object('ok', false, 'version', alt);
  end if;
  update public.spielstaende set daten = p_daten, version = alt + 1, geraet = left(p_geraet, 60), aktualisiert = now()
    where id = u returning version into neu;
  return jsonb_build_object('ok', true, 'version', neu);
end $$;

-- ----- Faire Rangliste: Ergebnis melden -----
-- p_punkte aus eigener Sicht: 1 Sieg, 0.5 Remis, 0 Niederlage.
create or replace function public.ergebnis_melden(p_spiel text, p_pid text, p_gegner uuid, p_punkte numeric) returns text
language plpgsql security definer set search_path = public as $$
declare
  u uuid := public._ich(); m public.meldungen; va uuid; vb uuid; pa numeric; heute integer;
  ea integer; eb integer; erw numeric; d integer;
begin
  if p_spiel not in ('schach', 'duell') or p_pid !~ '^[a-f0-9]{16,32}$' or p_punkte not in (0, 0.5, 1) then raise exception 'ungueltig'; end if;
  if p_gegner is null or p_gegner = u then raise exception 'ungueltig'; end if;
  if not exists (select 1 from public.profile where id = p_gegner) or not exists (select 1 from public.profile where id = u) then return 'ohne_profil'; end if;
  perform pg_advisory_xact_lock(hashtext('partie:' || p_pid));
  if exists (select 1 from public.partien where pid = p_pid) then return 'schon_fertig'; end if;
  insert into public.meldungen (pid, von, gegner, spiel, punkte) values (p_pid, u, p_gegner, p_spiel, p_punkte)
    on conflict (pid, von) do nothing;
  select * into m from public.meldungen where pid = p_pid and von = p_gegner;
  if not found then return 'wartet'; end if;
  if m.gegner <> u or m.spiel <> p_spiel then return 'streit'; end if;

  -- feste Reihenfolge, damit beide Seiten dieselbe Partie beschreiben
  if u < p_gegner then va := u; vb := p_gegner; pa := p_punkte; else va := p_gegner; vb := u; pa := m.punkte; end if;
  if p_punkte + m.punkte <> 1 then
    insert into public.partien (pid, spiel, a, b, status) values (p_pid, p_spiel, va, vb, 'streit');
    delete from public.meldungen where pid = p_pid;
    return 'streit';
  end if;
  -- höchstens 10 gewertete Partien pro Tag gegen denselben Gegner
  select count(*) into heute from public.partien
    where partien.a = va and partien.b = vb and partien.spiel = p_spiel and partien.status = 'gewertet' and partien.zeit > now() - interval '1 day';
  insert into public.wertungen (id, spiel) values (va, p_spiel), (vb, p_spiel) on conflict do nothing;
  if heute >= 10 then
    insert into public.partien (pid, spiel, a, b, punkte_a, status) values (p_pid, p_spiel, va, vb, pa, 'ungewertet');
    delete from public.meldungen where pid = p_pid;
    return 'ungewertet';
  end if;
  select elo into ea from public.wertungen where id = va and spiel = p_spiel for update;
  select elo into eb from public.wertungen where id = vb and spiel = p_spiel for update;
  erw := 1 / (1 + power(10::numeric, (eb - ea) / 400.0));
  d := round(32 * (pa - erw));
  update public.wertungen set elo = elo + d,
    siege = siege + (pa = 1)::int, remis = remis + (pa = 0.5)::int, niederlagen = niederlagen + (pa = 0)::int
    where id = va and spiel = p_spiel;
  update public.wertungen set elo = elo - d,
    siege = siege + (pa = 0)::int, remis = remis + (pa = 0.5)::int, niederlagen = niederlagen + (pa = 1)::int
    where id = vb and spiel = p_spiel;
  insert into public.partien (pid, spiel, a, b, punkte_a, elo_a, status) values (p_pid, p_spiel, va, vb, pa, d, 'gewertet');
  delete from public.meldungen where pid = p_pid;
  return 'gewertet';
end $$;

-- ----- Öffentlich lesbar -----
create or replace function public.profil_holen(p_name text) returns jsonb
language plpgsql security definer set search_path = public stable as $$
declare p public.profile;
begin
  select * into p from public.profile where name_klein = lower(btrim(p_name));
  if not found or (not p.sichtbar and p.id is distinct from auth.uid()) then return null; end if;
  return public._profil_json(p) || jsonb_build_object('ich', coalesce(p.id = auth.uid(), false));
end $$;

create or replace function public.spieler_suchen(p_text text) returns jsonb
language plpgsql security definer set search_path = public stable as $$
declare q text := lower(btrim(coalesce(p_text, '')));
begin
  if length(q) < 2 then return '[]'::jsonb; end if;
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return coalesce((select jsonb_agg(x) from (
    select jsonb_build_object('name', name, 'bild', bild, 'freundcode', freundcode) as x
    from public.profile
    where sichtbar and name_klein like q || '%' escape '\'
    order by name_klein limit 20) t), '[]'::jsonb);
end $$;

create or replace function public.rangliste_welt(p_spiel text) returns jsonb
language sql security definer set search_path = public stable as $$
  select coalesce(jsonb_agg(x order by elo desc), '[]'::jsonb) from (
    select jsonb_build_object('name', p.name, 'bild', p.bild, 'elo', w.elo, 'siege', w.siege, 'remis', w.remis, 'niederlagen', w.niederlagen, 'ich', coalesce(p.id = auth.uid(), false)) as x, w.elo
    from public.wertungen w join public.profile p on p.id = w.id
    where w.spiel = p_spiel and p.sichtbar and w.siege + w.remis + w.niederlagen > 0
    order by w.elo desc limit 100) t
$$;

-- Für "Spieler online": Namen zu den IDs, die gerade online sind (nur öffentliche Profile)
create or replace function public.profile_zu_ids(p_ids uuid[]) returns jsonb
language sql security definer set search_path = public stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'bild', bild, 'freundcode', freundcode, 'ich', coalesce(id = auth.uid(), false)) order by name_klein), '[]'::jsonb)
  from public.profile where sichtbar and id = any(p_ids[1:200])
$$;

-- Song-Quiz-Rekorde melden: {"artistId": punkte, …} – gespeichert wird nur, was besser ist als bisher
create or replace function public.song_rekorde_melden(p_rekorde jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare u uuid := public._ich(); k text; v jsonb; n integer := 0; p integer;
begin
  if jsonb_typeof(p_rekorde) <> 'object' then raise exception 'ungueltig'; end if;
  if not exists (select 1 from public.profile where id = u) then return 0; end if;
  for k, v in select * from jsonb_each(p_rekorde) limit 400 loop
    continue when k !~ '^[a-z0-9]{1,30}$' or jsonb_typeof(v) <> 'number';
    p := least(floor((v #>> '{}')::numeric), 10000);
    continue when p < 1;
    insert into public.song_rekorde (id, artist, punkte) values (u, k, p)
      on conflict (id, artist) do update set punkte = excluded.punkte, zeit = now() where song_rekorde.punkte < excluded.punkte;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;

create or replace function public.song_rangliste(p_artist text) returns jsonb
language sql security definer set search_path = public stable as $$
  select coalesce(jsonb_agg(x order by punkte desc, zeit), '[]'::jsonb) from (
    select jsonb_build_object('name', p.name, 'bild', p.bild, 'punkte', s.punkte, 'ich', coalesce(p.id = auth.uid(), false)) as x, s.punkte, s.zeit
    from public.song_rekorde s join public.profile p on p.id = s.id
    where s.artist = p_artist and p.sichtbar
    order by s.punkte desc, s.zeit limit 100) t
$$;

-- ----- Gemeinschaftsziel -----
-- Ziel und Grenzen: zusammen 10.000 ✨ pro Woche; jeder Spieler zählt höchstens 2.500 ✨ pro Woche, pro Aufruf höchstens 500.
create or replace function public._woche(p_versatz integer default 0) returns text language sql stable as $$
  select to_char((now() at time zone 'Europe/Berlin') + make_interval(weeks => p_versatz), 'IYYY-"KW"IW')
$$;
create or replace function public.gemeinschaft_stand() returns jsonb
language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'woche', public._woche(), 'ziel', 10000, 'max_pro_spieler', 2500,
    'summe', coalesce((select sum(staub) from public.gemeinschaft where woche = public._woche()), 0),
    'spieler', (select count(*) from public.gemeinschaft where woche = public._woche() and staub > 0),
    'ich', coalesce((select staub from public.gemeinschaft where woche = public._woche() and id = auth.uid()), 0),
    'ende', extract(epoch from (date_trunc('week', now() at time zone 'Europe/Berlin') + interval '7 days') at time zone 'Europe/Berlin')::bigint,
    'abholbar', coalesce((select jsonb_agg(g.woche order by g.woche) from public.gemeinschaft g
      where g.id = auth.uid() and g.staub > 0 and not g.belohnt and g.woche in (public._woche(), public._woche(-1))
        and (select sum(staub) from public.gemeinschaft x where x.woche = g.woche) >= 10000), '[]'::jsonb),
    'letzte', jsonb_build_object('woche', public._woche(-1), 'summe', coalesce((select sum(staub) from public.gemeinschaft where woche = public._woche(-1)), 0))
  )
$$;
create or replace function public.gemeinschaft_beitragen(p_staub integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := public._ich(); p integer := least(greatest(coalesce(p_staub, 0), 0), 500);
begin
  if not exists (select 1 from public.profile where id = u) then return public.gemeinschaft_stand(); end if;
  if p > 0 then
    insert into public.gemeinschaft (woche, id, staub) values (public._woche(), u, least(p, 2500))
      on conflict (woche, id) do update set staub = least(2500, gemeinschaft.staub + excluded.staub), zeit = now();
  end if;
  return public.gemeinschaft_stand();
end $$;
-- Belohnung abholen: einmal pro Woche, nur wenn das Ziel erreicht ist und man selbst mitgefüttert hat
create or replace function public.gemeinschaft_abholen() returns jsonb
language plpgsql security definer set search_path = public as $$
declare u uuid := public._ich(); w text; geholt jsonb := '[]'::jsonb;
begin
  for w in select g.woche from public.gemeinschaft g where g.id = u and g.staub > 0 and not g.belohnt and g.woche in (public._woche(), public._woche(-1))
      and (select sum(staub) from public.gemeinschaft x where x.woche = g.woche) >= 10000 loop
    update public.gemeinschaft set belohnt = true where woche = w and id = u and not belohnt;
    if found then geholt := geholt || to_jsonb(w); end if;
  end loop;
  return geholt;
end $$;

-- ----- Konto löschen (alles weg, auch der Login) -----
create or replace function public.konto_loeschen() returns boolean
language plpgsql security definer set search_path = public, auth as $$
declare u uuid := public._ich();
begin
  delete from public.meldungen where von = u or gegner = u;
  delete from public.gemeinschaft where id = u;
  delete from auth.users where id = u;   -- löscht über "on delete cascade" auch Profil, Spielstand und Wertungen
  return true;
end $$;

-- ----- Rechte: nur die Funktionen sind aufrufbar -----
revoke all on function public._ich(), public._profil_json(public.profile) from public, anon, authenticated;
revoke all on function public.konto_ich(), public.profil_anlegen(text), public.profil_speichern(jsonb, jsonb, text, boolean),
  public.stand_laden(), public.stand_speichern(jsonb, bigint, text, boolean), public.ergebnis_melden(text, text, uuid, numeric),
  public.konto_loeschen(), public.profil_holen(text), public.spieler_suchen(text), public.rangliste_welt(text), public.profile_zu_ids(uuid[]),
  public.song_rekorde_melden(jsonb), public.song_rangliste(text), public._woche(integer), public.gemeinschaft_stand(), public.gemeinschaft_beitragen(integer), public.gemeinschaft_abholen() from public;
grant execute on function public.konto_ich(), public.profil_anlegen(text), public.profil_speichern(jsonb, jsonb, text, boolean),
  public.stand_laden(), public.stand_speichern(jsonb, bigint, text, boolean), public.ergebnis_melden(text, text, uuid, numeric),
  public.konto_loeschen(), public.song_rekorde_melden(jsonb), public.gemeinschaft_beitragen(integer), public.gemeinschaft_abholen() to authenticated;
grant execute on function public.profil_holen(text), public.spieler_suchen(text), public.rangliste_welt(text), public.profile_zu_ids(uuid[]), public.song_rangliste(text), public.gemeinschaft_stand() to anon, authenticated;

-- ============================================================================
-- Volvo-Taxi: weltweite Bestenliste (Parkour-Level, Taxi-Schichten, Straßenkampf)
-- art: "pk:<level>" = Bestzeit in Sekunden (kleiner ist besser),
--      "taxi:arcade|lang|marathon" = Rekord in €, "kampf:siege" / "kampf:kombo" = Siege bzw. längste Kombo,
--      "kampf:bossrush" = Bestzeit im Bossrush in Sekunden (kleiner ist besser)
-- Gemeldet vom Browser des Spielers (wie die Song-Quiz-Rekorde), mit Plausibilitätsgrenzen.
-- ============================================================================
create table if not exists public.taxi_rekorde (
  id   uuid not null references auth.users on delete cascade,
  art  text not null check (art ~ '^(pk|taxi|kampf):[a-z0-9]{1,24}$'),
  wert numeric not null check (wert > 0 and wert < 1000000),
  zeit timestamptz not null default now(),
  primary key (id, art)
);
create index if not exists taxi_rekorde_art on public.taxi_rekorde (art, wert);
alter table public.taxi_rekorde enable row level security;
revoke all on public.taxi_rekorde from anon, authenticated;

create or replace function public.taxi_rekorde_melden(p_rekorde jsonb) returns integer
language plpgsql security definer set search_path = public as $$
declare u uuid := public._ich(); k text; v jsonb; n integer := 0; w numeric; ok boolean;
begin
  if jsonb_typeof(p_rekorde) <> 'object' then raise exception 'ungueltig'; end if;
  if not exists (select 1 from public.profile where id = u) then return 0; end if;
  for k, v in select * from jsonb_each(p_rekorde) limit 200 loop
    continue when k !~ '^(pk|taxi|kampf):[a-z0-9]{1,24}$' or jsonb_typeof(v) <> 'number';
    w := (v #>> '{}')::numeric;
    ok := case when k like 'pk:%' then w between 3 and 3600
               when k = 'kampf:bossrush' then w between 30 and 7200
               when k like 'taxi:%' then w between 1 and 200000
               when k = 'kampf:kombo' then w between 1 and 3000
               else w between 1 and 100000 end;
    continue when not ok;
    if k like 'pk:%' or k = 'kampf:bossrush' then
      w := round(w, 2);
      insert into public.taxi_rekorde (id, art, wert) values (u, k, w)
        on conflict (id, art) do update set wert = excluded.wert, zeit = now() where taxi_rekorde.wert > excluded.wert;
    else
      w := floor(w);
      insert into public.taxi_rekorde (id, art, wert) values (u, k, w)
        on conflict (id, art) do update set wert = excluded.wert, zeit = now() where taxi_rekorde.wert < excluded.wert;
    end if;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- Top 100 einer Wertung (nur öffentliche Profile)
create or replace function public.taxi_rangliste(p_art text) returns jsonb
language sql security definer set search_path = public stable as $$
  select coalesce(jsonb_agg(x order by platz), '[]'::jsonb) from (
    select jsonb_build_object('name', p.name, 'bild', p.bild, 'wert', t.wert, 'ich', coalesce(p.id = auth.uid(), false),
             'platz', row_number() over (order by case when p_art like 'pk:%' or p_art = 'kampf:bossrush' then t.wert else -t.wert end, t.zeit)) as x,
           row_number() over (order by case when p_art like 'pk:%' or p_art = 'kampf:bossrush' then t.wert else -t.wert end, t.zeit) as platz
    from public.taxi_rekorde t join public.profile p on p.id = t.id
    where t.art = p_art and p.sichtbar
    order by platz limit 100) s
$$;

-- Überblick über alle Wertungen: Bester, Anzahl Teilnehmer, eigener Wert und Platz
create or replace function public.taxi_uebersicht() returns jsonb
language sql security definer set search_path = public stable as $$
  with r as (
    select t.art, t.id, t.wert, p.name,
           row_number() over (partition by t.art order by case when t.art like 'pk:%' or t.art = 'kampf:bossrush' then t.wert else -t.wert end, t.zeit) as platz,
           count(*) over (partition by t.art) as n
    from public.taxi_rekorde t join public.profile p on p.id = t.id
    where p.sichtbar)
  select coalesce(jsonb_object_agg(a.art, jsonb_build_object('best', a.wert, 'name', a.name, 'n', a.n, 'mein', m.wert, 'platz', m.platz)), '{}'::jsonb)
  from r a left join r m on m.art = a.art and m.id = auth.uid()
  where a.platz = 1
$$;

revoke all on function public.taxi_rekorde_melden(jsonb), public.taxi_rangliste(text), public.taxi_uebersicht() from public;
grant execute on function public.taxi_rekorde_melden(jsonb) to authenticated;
grant execute on function public.taxi_rangliste(text), public.taxi_uebersicht() to anon, authenticated;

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
