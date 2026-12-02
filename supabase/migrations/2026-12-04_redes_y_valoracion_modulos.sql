-- ═════════════════════════════════════════════════════════════
-- Migración 2026-12-04 — Compartir en redes y valoración de módulos
--   1) social_shares: quien comparte su badge en LinkedIn (@RedCiber), X (@RedCiberSeg) o Facebook
--      (Red de Investigación Cibercrimen - Ciberseguridad y Cibercriminología) reporta el enlace.
--      50 puntos por cada canal distinto en que se publique cada badge (Muro de logros, LinkedIn, X, Facebook).
--   2) module_feedback: valoración de 1 a 5 y comentario opcional por módulo (+5 puntos por módulo).
--      Sirve para mejorar los contenidos: el administrador ve promedios y comentarios.
--   3) challenge_points y challenge_admin_stats se reemplazan para incluir lo anterior y la nota
--      promedio de las evaluaciones por curso.
-- Correr completa en Supabase → SQL Editor, DESPUÉS de 2026-12-03. Es idempotente.
-- ─────────────────────────────────────────────────────────────

-- 1) Publicaciones en redes.
create table if not exists public.social_shares (
  user_id uuid not null references auth.users (id) on delete cascade,
  path_id text not null,
  network text not null check (network in ('linkedin', 'x', 'facebook')),
  post_url text not null check (length(post_url) <= 500),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, path_id, network)
);
alter table public.social_shares enable row level security;
revoke all on public.social_shares from anon;
revoke insert, update, delete on public.social_shares from authenticated;

drop policy if exists "social_shares: read own or staff" on public.social_shares;
create policy "social_shares: read own or staff"
  on public.social_shares for select to authenticated
  using (user_id = auth.uid() or public.is_teacher());

create or replace function public.report_share(p_path text, p_network text, p_url text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text := btrim(coalesce(p_url, ''));
  v_ok boolean;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not exists (select 1 from public.certificates where user_id = auth.uid() and path_id = p_path) then
    raise exception 'BADGE_NOT_EARNED';
  end if;
  v_ok := case p_network
    when 'linkedin' then v_url ~* '^https://([a-z0-9-]+\.)?linkedin\.com/'
    when 'x'        then v_url ~* '^https://(www\.|mobile\.)?(x|twitter)\.com/[a-z0-9_]+/status/[0-9]+'
    when 'facebook' then v_url ~* '^https://([a-z0-9-]+\.)?(facebook\.com|fb\.com|fb\.watch)/'
    else null end;
  if v_ok is null then raise exception 'INVALID_NETWORK'; end if;
  if not v_ok or length(v_url) > 500 then raise exception 'INVALID_URL'; end if;

  insert into public.social_shares (user_id, path_id, network, post_url)
  values (auth.uid(), p_path, p_network, v_url)
  on conflict (user_id, path_id, network) do update
    set post_url = excluded.post_url, created_at = now(), revoked_at = null;
  return now();
end;
$$;
revoke execute on function public.report_share(text, text, text) from public, anon;
grant execute on function public.report_share(text, text, text) to authenticated;

-- 2) Valoración por módulo (índice del módulo, empezando en 0, como en course_progress).
create table if not exists public.module_feedback (
  user_id uuid not null references auth.users (id) on delete cascade,
  path_id text not null,
  module_index int not null check (module_index between 0 and 99),
  rating int not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  primary key (user_id, path_id, module_index)
);
alter table public.module_feedback enable row level security;
revoke all on public.module_feedback from anon;
revoke insert, update, delete on public.module_feedback from authenticated;

drop policy if exists "module_feedback: read own" on public.module_feedback;
create policy "module_feedback: read own"
  on public.module_feedback for select to authenticated
  using (user_id = auth.uid());

create or replace function public.rate_module(p_path text, p_module int, p_rating int, p_comment text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'INVALID_RATING'; end if;
  if not public.can_access_course(p_path) then raise exception 'NO_ACCESS'; end if;
  if p_module is null or p_module < 0
     or p_module >= coalesce((public.course_module_counts() ->> p_path)::int, 100) then
    raise exception 'INVALID_MODULE';
  end if;
  insert into public.module_feedback (user_id, path_id, module_index, rating, comment)
  values (auth.uid(), p_path, p_module, p_rating, nullif(left(btrim(coalesce(p_comment, '')), 400), ''))
  on conflict (user_id, path_id, module_index) do update
    set rating = excluded.rating, comment = excluded.comment, updated_at = now();
end;
$$;
revoke execute on function public.rate_module(text, int, int, text) from public, anon;
grant execute on function public.rate_module(text, int, int, text) to authenticated;

-- 3a) Puntos: publicaciones = canales distintos por badge (Muro/LinkedIn de publish_badge + redes),
--     valoraciones de módulos 5 puntos cada una.
drop function if exists public.challenge_points() cascade;
create or replace function public.challenge_points()
returns table (
  user_id uuid, name text, modules int, badges int, publications int,
  comments int, featured int, ratings int, points int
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
    select user_id, count(distinct (path_id, channel))::int as n from (
      select bp.user_id, bp.path_id, bp.channel from public.badge_publications bp
      where bp.created_at >= public.challenge_start() and bp.revoked_at is null
      union all
      select s.user_id, s.path_id, s.network from public.social_shares s
      where s.created_at >= public.challenge_start() and s.revoked_at is null
    ) u group by user_id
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
  ),
  r as (
    select mf.user_id, count(*)::int as n from public.module_feedback mf
    where mf.created_at >= public.challenge_start() group by mf.user_id
  )
  select p.id, p.name,
         coalesce(m.n, 0), coalesce(b.n, 0), coalesce(pub.n, 0), coalesce(c.n, 0), coalesce(f.n, 0), coalesce(r.n, 0),
         (10 * coalesce(m.n, 0) + 100 * coalesce(b.n, 0) + 50 * coalesce(pub.n, 0)
          + 15 * coalesce(c.n, 0) + 30 * coalesce(f.n, 0) + 5 * coalesce(r.n, 0))::int
  from p
  left join m on m.user_id = p.id
  left join b on b.user_id = p.id
  left join pub on pub.user_id = p.id
  left join c on c.user_id = p.id
  left join f on f.user_id = p.id
  left join r on r.user_id = p.id;
$$;
revoke execute on function public.challenge_points() from public, anon, authenticated;

-- Las funciones que dependían de challenge_points se recrean igual (el cascade las borró).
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

drop function if exists public.my_challenge_points();
create or replace function public.my_challenge_points()
returns table (
  points int, modules int, badges int, publications int, comments int, featured int,
  rank_position bigint, participants bigint, points_to_next int, hidden boolean, total_comments bigint,
  ratings int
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
         (select count(*) from public.course_wall_posts w where w.user_id = auth.uid()),
         me.ratings
  from me;
$$;
revoke execute on function public.my_challenge_points() from public, anon;
grant execute on function public.my_challenge_points() to authenticated;

-- 3b) Estadísticas del administrador: + nota promedio por curso, valoración por módulo,
--     comentarios recientes de los módulos y publicaciones por red.
create or replace function public.challenge_admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  if not public.is_admin() then
    raise exception 'ONLY_ADMIN';
  end if;

  select jsonb_build_object(
    'signups_by_week', coalesce((
      select jsonb_agg(jsonb_build_object('week', w, 'n', n) order by w)
      from (
        select to_char(date_trunc('week', created_at at time zone 'America/Bogota'), 'YYYY-MM-DD') as w, count(*) as n
        from public.profiles
        where created_at >= timestamptz '2026-11-01 00:00:00-05' and role not in ('admin', 'teacher', 'tutor')
        group by 1
      ) s), '[]'::jsonb),

    'by_role', coalesce((
      select jsonb_agg(jsonb_build_object('role', role, 'n', n) order by n desc)
      from (select role, count(*) as n from public.profiles group by role) r), '[]'::jsonb),

    'courses', coalesce((
      select jsonb_agg(jsonb_build_object(
               'path', cp.path_id, 'started', cp.started, 'avg_modules', cp.avg_modules,
               'total_modules', (public.course_module_counts() ->> cp.path_id)::int,
               'badges', coalesce(c.n, 0), 'avg_score', sc.avg_score,
               'avg_rating', fb.avg_rating, 'ratings', coalesce(fb.n, 0)) order by cp.started desc)
      from (
        select path_id, count(*) as started,
               round(avg(cardinality(completed_modules))::numeric, 1) as avg_modules
        from public.course_progress group by path_id
      ) cp
      left join (select path_id, count(*) as n from public.certificates group by path_id) c on c.path_id = cp.path_id
      left join (
        select cp2.path_id,
               round(avg((e.v ->> 'score')::numeric / nullif((e.v ->> 'maxScore')::numeric, 0)) * 100) as avg_score
        from public.course_progress cp2
        cross join lateral jsonb_each(cp2.scores) as e(k, v)
        where jsonb_typeof(e.v) = 'object' and (e.v ->> 'maxScore') is not null
        group by cp2.path_id
      ) sc on sc.path_id = cp.path_id
      left join (
        select path_id, round(avg(rating)::numeric, 1) as avg_rating, count(*) as n
        from public.module_feedback group by path_id
      ) fb on fb.path_id = cp.path_id), '[]'::jsonb),

    'funnel', coalesce((
      select jsonb_object_agg(f.path_id, f.steps)
      from (
        select p.path_id,
               jsonb_agg(jsonb_build_object(
                 'module', g.i + 1,
                 'n', (select count(*) from public.course_progress cp
                       where cp.path_id = p.path_id and g.i = any(cp.completed_modules)),
                 'rating', (select round(avg(rating)::numeric, 1) from public.module_feedback mf
                            where mf.path_id = p.path_id and mf.module_index = g.i),
                 'ratings', (select count(*) from public.module_feedback mf
                             where mf.path_id = p.path_id and mf.module_index = g.i)) order by g.i) as steps
        from (values ('ia_farmacias'), ('antisuplantacion_seguros')) as p(path_id)
        cross join lateral generate_series(0, coalesce((public.course_module_counts() ->> p.path_id)::int, 1) - 1) as g(i)
        group by p.path_id
      ) f), '{}'::jsonb),

    'walls', coalesce((
      select jsonb_agg(jsonb_build_object('path', path_id, 'posts', posts, 'authors', authors,
                                          'last7', last7, 'featured', featured) order by posts desc)
      from (
        select path_id, count(*) as posts, count(distinct user_id) as authors,
               count(*) filter (where created_at >= now() - interval '7 days') as last7,
               count(*) filter (where featured) as featured
        from public.course_wall_posts
        where created_at >= public.challenge_start()
        group by path_id
      ) w), '[]'::jsonb),

    -- Publicaciones en redes por canal (incluye LinkedIn y Muro de logros de publish_badge).
    'shares', coalesce((
      select jsonb_agg(jsonb_build_object('network', network, 'n', n) order by n desc)
      from (
        select network, count(*) as n from (
          select s.network from public.social_shares s where s.revoked_at is null
          union all
          select case when bp.channel = 'linkedin' then 'linkedin' else 'muro' end
          from public.badge_publications bp
          where bp.revoked_at is null
            and not exists (select 1 from public.social_shares s2
                            where s2.user_id = bp.user_id and s2.path_id = bp.path_id
                              and s2.network = bp.channel)
        ) u group by network
      ) t), '[]'::jsonb),

    -- Últimos comentarios de los módulos (nombre corto, sin correo): insumo para mejorar contenidos.
    'feedback', coalesce((
      select jsonb_agg(x order by (x ->> 'at') desc)
      from (
        select jsonb_build_object('path', mf.path_id, 'module', mf.module_index + 1, 'rating', mf.rating,
                                  'comment', mf.comment, 'name', public.short_name(p.name),
                                  'at', coalesce(mf.updated_at, mf.created_at)) as x
        from public.module_feedback mf
        join public.profiles p on p.id = mf.user_id
        where mf.comment is not null
        order by coalesce(mf.updated_at, mf.created_at) desc
        limit 30
      ) l), '[]'::jsonb),

    'participants', (select count(*) from public.challenge_points() where points > 0)
  ) into v;

  return v;
end;
$$;
revoke execute on function public.challenge_admin_stats() from public, anon;
grant execute on function public.challenge_admin_stats() to authenticated;

-- Verificación: debe listar 4 funciones.
select proname from pg_proc
where proname in ('report_share', 'rate_module', 'challenge_scoreboard', 'my_challenge_points')
order by 1;

/* Revisar publicaciones en redes (administrador):
   select u.email, s.path_id, s.network, s.post_url, s.created_at
   from public.social_shares s join auth.users u on u.id = s.user_id order by s.created_at desc;
   Anular una:  update public.social_shares set revoked_at = now()
                where post_url = '<enlace>';
*/
