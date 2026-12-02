-- Campaña hasta el 31 de enero de 2027: además de los cursos de su rol (regla de cohorte),
-- cualquier usuario registrado puede estudiar SOLO los dos cursos especiales:
-- «IA y Ciberseguridad para Droguerías» y «Antisuplantación de Identidad en el Sector Asegurador».
-- Las demás rutas y los niveles del mapa vuelven a la regla de cohorte.
create or replace function public.can_access_course(p_path text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_access_course_cohort(p_path)
      or (auth.uid() is not null
          and public.campaign_open()
          and p_path in ('ia_farmacias', 'antisuplantacion_seguros'));
$$;

revoke execute on function public.can_access_course(text) from public, anon;
grant execute on function public.can_access_course(text) to authenticated;

select public.campaign_open() as campana_abierta,
       (select count(*) from public.profiles where role = 'free_student') as registros_gratuitos;

/* Migración 2026-12-01 — Campaña: solo Droguerías y Antisuplantación abiertos para todos.
   · Durante la campaña (hasta el 31/01/2027, 23:59 hora de Colombia), cualquier usuario registrado
     ve, además de los cursos de su rol, los cursos ia_farmacias y antisuplantacion_seguros.
   · Se cierran para el público general las rutas y niveles que abría la migración 2026-11-25
     (CERTs/CSIRTs, CTI y los niveles Intermedio y Avanzado): vuelven a la regla de cada rol.
     El avance, los entregables y los badges ya ganados se conservan.
   · El registro gratuito sigue abierto hasta el 31/01/2027 (no cambia handle_new_user).
   · Muro, grupos y entregas con archivos siguen solo para la cohorte de cada curso.
   Correr en Supabase → SQL Editor (proyecto quzuorohzfxmgnvrqppb). Es idempotente.
   Debe mostrar: campana_abierta = true y el número de registros gratuitos. */
