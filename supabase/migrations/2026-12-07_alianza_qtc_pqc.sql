-- ═════════════════════════════════════════════════════════════
-- Migración 2026-12-07 — Alianza QTC-CO: ruta de Criptografía Poscuántica (PQC)
--   follow_declarations: el usuario declara que sigue las páginas de LinkedIn que pide una ruta
--   (PQC: Quantum Think Centre Colombia y RedCiber). LinkedIn no permite verificarlo; queda la fecha.
--   Es requisito, junto con publicar el badge del Básico, para abrir el nivel Intermedio PQC.
-- Correr completa en Supabase → SQL Editor. Es idempotente.
-- ─────────────────────────────────────────────────────────────

create table if not exists public.follow_declarations (
  user_id uuid not null references auth.users (id) on delete cascade,
  track_id text not null check (length(track_id) <= 60),
  pages text[] not null default '{}',
  declared_at timestamptz not null default now(),
  primary key (user_id, track_id)
);
alter table public.follow_declarations enable row level security;
revoke all on public.follow_declarations from anon;
revoke insert, update, delete on public.follow_declarations from authenticated;

drop policy if exists "follow_declarations: read own or staff" on public.follow_declarations;
create policy "follow_declarations: read own or staff"
  on public.follow_declarations for select to authenticated
  using (user_id = auth.uid() or public.is_teacher());

create or replace function public.declare_follows(p_track text, p_pages text[])
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_at timestamptz;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_track is null or p_track !~ '^[a-z0-9_]{1,60}$' then raise exception 'INVALID_TRACK'; end if;
  insert into public.follow_declarations (user_id, track_id, pages)
  values (auth.uid(), p_track, coalesce(p_pages[1:10], '{}'))
  on conflict (user_id, track_id) do update set pages = excluded.pages
  returning declared_at into v_at;
  return v_at;
end;
$$;

revoke execute on function public.declare_follows(text, text[]) from public, anon;
grant execute on function public.declare_follows(text, text[]) to authenticated;
