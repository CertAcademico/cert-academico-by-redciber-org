-- ═════════════════════════════════════════════════════════════
-- Migración 2026-12-02 — Reto del Muro: puntos, scoreboard y estadísticas de la campaña
-- (1 dic 2026 – 31 ene 2027, hora de Colombia).
--   1) El muro de los cursos de la campaña (Droguerías y Antisuplantación) se abre a quien pueda estudiarlos
--      (can_access_course). Los demás muros siguen solo para su cohorte.
--   2) Comentarios destacados (⭐): solo el administrador los marca.
--   3) Puntos: módulo 10 · badge 100 · badge publicado 50 · comentario de 80+ caracteres 15
--      (máx. 3 por día) · comentario destacado +30.
--   4) Scoreboard: Top 10 con nombre corto (sin correos); cada quien puede ocultarse.
--   5) Estadísticas agregadas de la campaña, visibles también en la página de inicio (anon).
-- Correr completa en Supabase → SQL Editor, DESPUÉS de 2026-12-01. Es idempotente.
-- ─────────────────────────────────────────────────────────────

create or replace function public.challenge_start()
returns timestamptz language sql immutable
as $$ select timestamptz '2026-12-01 00:00:00-05'; $$;

-- 1) Muro: cohorte, o cualquier registrado en los cursos que abre la campaña.
drop policy if exists "wall: read if course access" on public.course_wall_posts;
create policy "wall: read if course access"
  on public.course_wall_posts for select to authenticated
  using (public.can_access_course(path_id));

drop policy if exists "wall: post if course access" on public.course_wall_posts;
create policy "wall: post if course access"
  on public.course_wall_posts for insert to authenticated
  with check (public.can_access_course(path_id) and auth.uid() is not null);

-- 2) Destacados.
alter table public.course_wall_posts add column if not exists featured boolean not null default false;

create or replace function public.wall_set_author()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.author_name := coalesce((select name from public.profiles where id = auth.uid()), 'Participante');
    new.created_at := now();
    new.updated_at := null;
    new.featured := false;
  else
    new.user_id := old.user_id;
    new.author_name := old.author_name;
    new.path_id := old.path_id;
    new.created_at := old.created_at;
    if not public.is_admin() then
      new.featured := old.featured;
    end if;
    -- Marcar como destacado no cuenta como edición.
    new.updated_at := case when new.body is distinct from old.body then now() else old.updated_at end;
  end if;
  return new;
end;
$$;

create or replace function public.wall_set_featured(p_id uuid, p_featured boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'ONLY_ADMIN';
  end if;
  update public.course_wall_posts set featured = p_featured where id = p_id;
end;
$$;
revoke execute on function public.wall_set_featured(uuid, boolean) from public, anon;
grant execute on function public.wall_set_featured(uuid, boolean) to authenticated;

-- 4) Quién no quiere aparecer en el Top 10 (sigue sumando puntos y ve su posición).
create table if not exists public.scoreboard_hidden (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.scoreboard_hidden enable row level security;
revoke all on public.scoreboard_hidden from anon;

create or replace function public.set_scoreboard_hidden(p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_hidden then
    insert into public.scoreboard_hidden (user_id) values (auth.uid()) on conflict do nothing;
  else
    delete from public.scoreboard_hidden where user_id = auth.uid();
  end if;
end;
$$;
revoke execute on function public.set_scoreboard_hidden(boolean) from public, anon;
grant execute on function public.set_scoreboard_hidden(boolean) to authenticated;

-- 3) Puntos de cada participante (función interna: no se expone directamente).
--    Módulos: los de los cursos de la campaña y los de cursos empezados desde el 1 de diciembre,
--    topados al número de módulos del curso. Lo demás cuenta solo desde el inicio del reto.
create or replace function public.challenge_points()
returns table (
  user_id uuid, name text, modules int, badges int, publications int,
  comments int, featured int, points int
)
language sql
stable
security definer
set search_path = public
as $$
  with p as (
    select id, name from public.profiles where role not in ('admin', 'teacher', 'tutor')
  ),
  m as (
    select cp.user_id,
           sum(least(
             (select count(distinct x) from unnest(cp.completed_modules) as x),
             coalesce((public.course_module_counts() ->> cp.path_id)::int, 10)
           ))::int as n
    from public.course_progress cp
    where cp.path_id in ('ia_farmacias', 'antisuplantacion_seguros')
       or cp.started_at >= public.challenge_start()
    group by cp.user_id
  ),
  b as (
    select c.user_id, count(*)::int as n from public.certificates c
    where c.issued_at >= public.challenge_start() group by c.user_id
  ),
  pub as (
    select bp.user_id, count(*)::int as n from public.badge_publications bp
    where bp.created_at >= public.challenge_start() and bp.revoked_at is null group by bp.user_id
  ),
  per_day as (
    select w.user_id, least(count(*), 3)::int as n
    from public.course_wall_posts w
    where w.created_at >= public.challenge_start() and char_length(btrim(w.body)) >= 80
    group by w.user_id, (w.created_at at time zone 'America/Bogota')::date
  ),
  c as (select user_id, sum(n)::int as n from per_day group by user_id),
  f as (
    select w.user_id, count(*)::int as n from public.course_wall_posts w
    where w.created_at >= public.challenge_start() and w.featured group by w.user_id
  )
  select p.id, p.name,
         coalesce(m.n, 0), coalesce(b.n, 0), coalesce(pub.n, 0), coalesce(c.n, 0), coalesce(f.n, 0),
         (10 * coalesce(m.n, 0) + 100 * coalesce(b.n, 0) + 50 * coalesce(pub.n, 0)
          + 15 * coalesce(c.n, 0) + 30 * coalesce(f.n, 0))::int
  from p
  left join m on m.user_id = p.id
  left join b on b.user_id = p.id
  left join pub on pub.user_id = p.id
  left join c on c.user_id = p.id
  left join f on f.user_id = p.id;
$$;
revoke execute on function public.challenge_points() from public, anon, authenticated;

-- Nombre corto para el Top 10: primer nombre + inicial del segundo ("Laura S.").
create or replace function public.short_name(p_name text)
returns text language sql immutable
as $$
  select case
    when coalesce(btrim(p_name), '') = '' or position('@' in p_name) > 0 then 'Participante'
    else initcap(split_part(btrim(p_name), ' ', 1))
         || coalesce(' ' || upper(left(nullif(split_part(regexp_replace(btrim(p_name), '\s+', ' ', 'g'), ' ', 2), ''), 1)) || '.', '')
  end;
$$;

-- Top 10 (cualquier usuario registrado). Solo quien tiene puntos y no se ocultó.
drop function if exists public.challenge_scoreboard();
create or replace function public.challenge_scoreboard()
returns table (rank_position bigint, display_name text, points int, badges int, comments int, is_me boolean)
language sql
stable
security definer
set search_path = public
as $$
  select rank() over (order by s.points desc) as rank_position,
         public.short_name(s.name), s.points, s.badges, s.comments, s.user_id = auth.uid()
  from public.challenge_points() s
  where auth.uid() is not null
    and s.points > 0
    and not exists (select 1 from public.scoreboard_hidden h where h.user_id = s.user_id)
  order by s.points desc, public.short_name(s.name)
  limit 10;
$$;
revoke execute on function public.challenge_scoreboard() from public, anon;
grant execute on function public.challenge_scoreboard() to authenticated;

-- Mis puntos, mi posición (entre todos los que tienen puntos) y cuánto me falta para subir.
drop function if exists public.my_challenge_points();
create or replace function public.my_challenge_points()
returns table (
  points int, modules int, badges int, publications int, comments int, featured int,
  rank_position bigint, participants bigint, points_to_next int, hidden boolean, total_comments bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with s as (select * from public.challenge_points()),
       me as (select * from s where s.user_id = auth.uid())
  select me.points, me.modules, me.badges, me.publications, me.comments, me.featured,
         case when me.points > 0 then (select count(*) + 1 from s where s.points > me.points) end,
         (select count(*) from s where s.points > 0),
         (select min(s.points) - me.points from s where s.points > me.points),
         exists (select 1 from public.scoreboard_hidden h where h.user_id = auth.uid()),
         (select count(*) from public.course_wall_posts w where w.user_id = auth.uid())
  from me;
$$;
revoke execute on function public.my_challenge_points() from public, anon;
grant execute on function public.my_challenge_points() to authenticated;

-- 5) Estadísticas agregadas (sin datos personales): también para la página de inicio.
drop function if exists public.challenge_stats();
create or replace function public.challenge_stats()
returns table (learners bigint, modules_done bigint, badges bigint, comments bigint, badge_goal int)
language sql
stable
security definer
set search_path = public
as $$
  select (select count(*) from public.profiles where role not in ('admin', 'teacher', 'tutor')),
         (select coalesce(sum(cardinality(completed_modules)), 0) from public.course_progress),
         (select count(*) from public.certificates where issued_at >= public.challenge_start()),
         (select count(*) from public.course_wall_posts where created_at >= public.challenge_start()),
         500;
$$;
revoke execute on function public.challenge_stats() from public;
grant execute on function public.challenge_stats() to anon, authenticated;

-- Verificación
select * from public.challenge_stats();

/* Para el administrador, ranking completo con correo (no se expone en la app):
   select s.*, u.email from public.challenge_points() s join auth.users u on u.id = s.user_id
   where s.points > 0 order by s.points desc;
*/
