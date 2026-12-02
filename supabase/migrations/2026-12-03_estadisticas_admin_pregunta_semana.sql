-- ═════════════════════════════════════════════════════════════
-- Migración 2026-12-03 — Estadísticas para el administrador y Pregunta de la semana
--   1) challenge_admin_stats(): registros por semana, avance por curso, participación en los muros
--      y embudo por módulo de los cursos de la campaña. Solo admin; sin correos.
--   2) Pregunta de la semana: el administrador fija (📌) una publicación por muro; se muestra arriba.
-- Correr completa en Supabase → SQL Editor, DESPUÉS de 2026-12-02. Es idempotente.
-- ─────────────────────────────────────────────────────────────

-- 2) Publicación fijada.
alter table public.course_wall_posts add column if not exists pinned boolean not null default false;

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
    new.pinned := false;
  else
    new.user_id := old.user_id;
    new.author_name := old.author_name;
    new.path_id := old.path_id;
    new.created_at := old.created_at;
    if not public.is_admin() then
      new.featured := old.featured;
      new.pinned := old.pinned;
    end if;
    -- Destacar o fijar no cuenta como edición.
    new.updated_at := case when new.body is distinct from old.body then now() else old.updated_at end;
  end if;
  return new;
end;
$$;

-- Fija una publicación (y desfija las demás del mismo muro) o la desfija. Solo admin.
create or replace function public.wall_set_pinned(p_id uuid, p_pinned boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_path text;
begin
  if not public.is_admin() then
    raise exception 'ONLY_ADMIN';
  end if;
  select path_id into v_path from public.course_wall_posts where id = p_id;
  if v_path is null then return; end if;
  if p_pinned then
    update public.course_wall_posts set pinned = false where path_id = v_path and pinned and id <> p_id;
  end if;
  update public.course_wall_posts set pinned = p_pinned where id = p_id;
end;
$$;
revoke execute on function public.wall_set_pinned(uuid, boolean) from public, anon;
grant execute on function public.wall_set_pinned(uuid, boolean) to authenticated;

-- 1) Estadísticas para el administrador.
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
    -- Registros por semana (lunes, hora de Colombia) desde el 1 de noviembre.
    'signups_by_week', coalesce((
      select jsonb_agg(jsonb_build_object('week', w, 'n', n) order by w)
      from (
        select to_char(date_trunc('week', created_at at time zone 'America/Bogota'), 'YYYY-MM-DD') as w, count(*) as n
        from public.profiles
        where created_at >= timestamptz '2026-11-01 00:00:00-05' and role not in ('admin', 'teacher', 'tutor')
        group by 1
      ) s), '[]'::jsonb),

    -- Personas por tipo de usuario.
    'by_role', coalesce((
      select jsonb_agg(jsonb_build_object('role', role, 'n', n) order by n desc)
      from (select role, count(*) as n from public.profiles group by role) r), '[]'::jsonb),

    -- Avance por curso: quiénes empezaron, módulos promedio, badges emitidos.
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object(
               'path', cp.path_id, 'started', cp.started, 'avg_modules', cp.avg_modules,
               'total_modules', (public.course_module_counts() ->> cp.path_id)::int,
               'badges', coalesce(c.n, 0)) order by cp.started desc)
      from (
        select path_id, count(*) as started,
               round(avg(cardinality(completed_modules))::numeric, 1) as avg_modules
        from public.course_progress group by path_id
      ) cp
      left join (select path_id, count(*) as n from public.certificates group by path_id) c on c.path_id = cp.path_id), '[]'::jsonb),

    -- Embudo: cuántas personas completaron cada módulo de los cursos de la campaña.
    'funnel', coalesce((
      select jsonb_object_agg(f.path_id, f.steps)
      from (
        select p.path_id,
               jsonb_agg(jsonb_build_object('module', g.i + 1, 'n', (
                 select count(*) from public.course_progress cp
                 where cp.path_id = p.path_id and g.i = any(cp.completed_modules))) order by g.i) as steps
        from (values ('ia_farmacias'), ('antisuplantacion_seguros')) as p(path_id)
        cross join lateral generate_series(0, coalesce((public.course_module_counts() ->> p.path_id)::int, 1) - 1) as g(i)
        group by p.path_id
      ) f), '{}'::jsonb),

    -- Participación en los muros desde el inicio del reto.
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

    'participants', (select count(*) from public.challenge_points() where points > 0)
  ) into v;

  return v;
end;
$$;
revoke execute on function public.challenge_admin_stats() from public, anon;
grant execute on function public.challenge_admin_stats() to authenticated;

-- Verificación: debe listar las dos funciones nuevas.
select proname from pg_proc where proname in ('wall_set_pinned', 'challenge_admin_stats') order by 1;
