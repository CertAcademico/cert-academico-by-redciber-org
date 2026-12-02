-- ═════════════════════════════════════════════════════════════
-- Migración 2026-12-05 — Sin nombres de aliados en la biblioteca de los cursos
-- Quita el enlace al sitio de la entidad aliada y su nombre en la fuente, la descripción y las etiquetas
-- de los recursos del curso de antisuplantación. No toca avance, badges ni certificados.
-- Correr completa en Supabase → SQL Editor. Es idempotente.
-- ─────────────────────────────────────────────────────────────

delete from public.course_resources
where path_id = 'antisuplantacion_seguros'
  and (url ilike '%inif.com.co%' or title ilike 'INIF%');

update public.course_resources
set source = btrim(regexp_replace(source, '\s*INIF\s*×\s*', '', 'gi'))
where source ~* 'INIF';

update public.course_resources
set description = regexp_replace(description, 'Fasecolda, INIF,', 'Fasecolda, investigación antifraude del sector,', 'g')
where description ~* 'INIF';

update public.course_resources
set tags = array_remove(tags, 'INIF')
where 'INIF' = any(tags);

-- Verificación: debe dar 0.
select count(*) as recursos_con_el_nombre
from public.course_resources
where title ~* 'inif|coopidrogas' or description ~* 'inif|coopidrogas'
   or source ~* 'inif|coopidrogas' or coalesce(url, '') ~* 'inif|coopidrogas'
   or array_to_string(tags, ' ') ~* 'inif|coopidrogas';
