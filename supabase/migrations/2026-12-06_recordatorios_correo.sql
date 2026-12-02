-- ═════════════════════════════════════════════════════════════
-- Migración 2026-12-06 — Recordatorios por correo según la interacción
-- Cada mañana (cron de Vercel → /api/send-nudges) se eligen hasta N personas y se les envía UN correo
-- según su situación. Prioridad (se toma la primera que aplique):
--   1 reclamar     terminó el curso y no ha pedido su badge
--   2 casi         le faltan 1–2 módulos y lleva 2+ días sin entrar
--   3 publicar     tiene badge (desde el inicio del reto) con 1+ día y no lo ha publicado en ninguna red
--   4 enfriado     empezó, le faltan 3+ módulos y lleva 7+ días sin entrar
--   5 sin_empezar  registro gratuito con 3+ días y ningún módulo completado
-- Topes: 1 correo por persona cada 5 días; cada recordatorio (segmento + curso) se envía una sola vez;
-- nunca al personal ni a quien se dio de baja. Correos y tokens solo los ve el servidor (service_role).
-- Correr completa en Supabase → SQL Editor, DESPUÉS de 2026-12-04. Es idempotente.
-- ─────────────────────────────────────────────────────────────

-- Baja de recordatorios (enlace con token en cada correo).
create table if not exists public.email_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  unsubscribed_at timestamptz
);
alter table public.email_prefs enable row level security;
revoke all on public.email_prefs from anon, authenticated;

-- Registro de cada envío.
create table if not exists public.nudge_log (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  segment text not null,
  path_id text,
  sent_at timestamptz not null default now(),
  ok boolean not null default true,
  error text
);
create index if not exists nudge_log_user_sent on public.nudge_log (user_id, sent_at desc);
alter table public.nudge_log enable row level security;
revoke all on public.nudge_log from anon, authenticated;

-- Interruptor y tope diario (Resend gratis: 100 correos/día).
create table if not exists public.nudge_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default true,
  daily_max int not null default 90 check (daily_max between 0 and 1000),
  updated_at timestamptz not null default now()
);
insert into public.nudge_settings (id) values (1) on conflict do nothing;
alter table public.nudge_settings enable row level security;
revoke all on public.nudge_settings from anon, authenticated;

-- Situación de cada participante (sin topes de frecuencia). Uso interno.
create or replace function public.nudge_segments()
returns table (user_id uuid, segment text, path_id text, done int, total int, priority int, last_active timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  with prog as (
    select cp.user_id, cp.path_id, cp.completed_at, cp.last_accessed_at,
           (select count(distinct x) from unnest(cp.completed_modules) as x)::int as done,
           (public.course_module_counts() ->> cp.path_id)::int as total
    from public.course_progress cp
    where public.course_module_counts() ? cp.path_id
  ),
  cert as (select c.user_id, c.path_id, c.issued_at from public.certificates c),
  cand as (
    select p.user_id, 'reclamar'::text, p.path_id, p.done, p.total, 1, p.last_accessed_at
    from prog p
    where p.completed_at is not null and p.done >= p.total
      and not exists (select 1 from cert c where c.user_id = p.user_id and c.path_id = p.path_id)
    union all
    select p.user_id, 'casi', p.path_id, p.done, p.total, 2, p.last_accessed_at
    from prog p
    where p.done > 0 and p.total - p.done between 1 and 2
      and p.last_accessed_at < now() - interval '2 days'
      and not exists (select 1 from cert c where c.user_id = p.user_id and c.path_id = p.path_id)
    union all
    select c.user_id, 'publicar', c.path_id, null::int, null::int, 3, c.issued_at
    from cert c
    where c.issued_at >= public.challenge_start() and c.issued_at < now() - interval '1 day'
      and public.course_module_counts() ? c.path_id
      and not exists (select 1 from public.badge_publications b
                      where b.user_id = c.user_id and b.path_id = c.path_id and b.revoked_at is null)
      and not exists (select 1 from public.social_shares s
                      where s.user_id = c.user_id and s.path_id = c.path_id and s.revoked_at is null)
    union all
    select p.user_id, 'enfriado', p.path_id, p.done, p.total, 4, p.last_accessed_at
    from prog p
    where p.done > 0 and p.total - p.done >= 3
      and p.last_accessed_at < now() - interval '7 days'
      and not exists (select 1 from cert c where c.user_id = p.user_id and c.path_id = p.path_id)
    union all
    select pr.id, 'sin_empezar', null::text, 0, null::int, 5, pr.created_at
    from public.profiles pr
    where pr.role = 'free_student' and pr.created_at < now() - interval '3 days'
      and not exists (select 1 from prog p where p.user_id = pr.id and p.done > 0)
  )
  select c.* from cand c
  join public.profiles pr on pr.id = c.user_id
  where pr.role not in ('admin', 'teacher', 'tutor');
$$;
revoke execute on function public.nudge_segments() from public, anon, authenticated;

-- Lote de hoy: aplica topes y devuelve correo, nombre y token de baja. Solo el servidor (service_role).
create or replace function public.nudge_candidates(p_limit int)
returns table (user_id uuid, email text, name text, segment text, path_id text, done int, total int, token uuid)
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.email_prefs (user_id)
  select id from public.profiles on conflict do nothing;

  return query
  with eligible as (
    select s.*, row_number() over (partition by s.user_id order by s.priority, s.last_active desc nulls last) as rn
    from public.nudge_segments() s
    where not exists (select 1 from public.email_prefs e where e.user_id = s.user_id and e.unsubscribed_at is not null)
      and not exists (select 1 from public.nudge_log l where l.user_id = s.user_id and l.ok
                      and l.sent_at > now() - interval '5 days')
      and not exists (select 1 from public.nudge_log l where l.user_id = s.user_id and l.ok
                      and l.segment = s.segment and l.path_id is not distinct from s.path_id)
  )
  select el.user_id, u.email::text, pr.name, el.segment, el.path_id, el.done, el.total, e.token
  from eligible el
  join auth.users u on u.id = el.user_id
  join public.profiles pr on pr.id = el.user_id
  join public.email_prefs e on e.user_id = el.user_id
  where el.rn = 1 and u.email is not null
  order by el.priority, el.last_active desc nulls last
  limit greatest(coalesce(p_limit, 0), 0);
end;
$$;
revoke execute on function public.nudge_candidates(int) from public, anon, authenticated;
grant execute on function public.nudge_candidates(int) to service_role;

-- Panel del administrador: segmentos, envíos y resultados (sin datos personales).
create or replace function public.nudge_admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  if not public.is_admin() then raise exception 'ONLY_ADMIN'; end if;
  select jsonb_build_object(
    'enabled', (select enabled from public.nudge_settings where id = 1),
    'daily_max', (select daily_max from public.nudge_settings where id = 1),
    'unsubscribed', (select count(*) from public.email_prefs where unsubscribed_at is not null),
    'last_sent', (select max(sent_at) from public.nudge_log where ok),
    'sent_today', (select count(*) from public.nudge_log where ok
                   and (sent_at at time zone 'America/Bogota')::date = (now() at time zone 'America/Bogota')::date),
    'segments', coalesce((
      select jsonb_object_agg(segment, n) from (
        select segment, count(distinct user_id) as n from public.nudge_segments() group by segment
      ) x), '{}'::jsonb),
    'results', coalesce((
      select jsonb_object_agg(segment, jsonb_build_object('sent', sent, 'errors', errors, 'returned', returned, 'badges', badges))
      from (
        select l.segment,
               count(*) filter (where l.ok) as sent,
               count(*) filter (where not l.ok) as errors,
               -- Volvió a entrar a algún curso en los 7 días siguientes al correo.
               count(*) filter (where l.ok and exists (
                 select 1 from public.course_progress cp
                 where cp.user_id = l.user_id and cp.last_accessed_at > l.sent_at
                   and cp.last_accessed_at < l.sent_at + interval '7 days')) as returned,
               -- Obtuvo un badge (o publicó, para el segmento 'publicar') después del correo.
               count(*) filter (where l.ok and (
                 (l.segment <> 'publicar' and exists (select 1 from public.certificates c
                   where c.user_id = l.user_id and c.issued_at > l.sent_at))
                 or (l.segment = 'publicar' and (
                   exists (select 1 from public.badge_publications b where b.user_id = l.user_id and b.created_at > l.sent_at)
                   or exists (select 1 from public.social_shares s where s.user_id = l.user_id and s.created_at > l.sent_at)))
               )) as badges
        from public.nudge_log l
        group by l.segment
      ) r), '{}'::jsonb)
  ) into v;
  return v;
end;
$$;
revoke execute on function public.nudge_admin_stats() from public, anon;
grant execute on function public.nudge_admin_stats() to authenticated;

create or replace function public.set_nudge_settings(p_enabled boolean, p_daily_max int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'ONLY_ADMIN'; end if;
  update public.nudge_settings
  set enabled = coalesce(p_enabled, enabled),
      daily_max = coalesce(p_daily_max, daily_max),
      updated_at = now()
  where id = 1;
end;
$$;
revoke execute on function public.set_nudge_settings(boolean, int) from public, anon;
grant execute on function public.set_nudge_settings(boolean, int) to authenticated;

-- Verificación: cuántas personas hay hoy en cada segmento.
select segment, count(distinct user_id) as personas from public.nudge_segments() group by segment order by 1;
