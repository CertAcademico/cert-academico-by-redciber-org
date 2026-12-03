// Mapa de expertise: cada ruta tiene tres niveles. El Básico es el curso que ya existía (su
// progreso y su badge no cambian); Intermedio y Avanzado son cursos nuevos que se desbloquean
// al terminar el nivel anterior. `null` = nivel aún no publicado ("Próximamente").
// Si se publica un nivel nuevo, agregarlo también a course_module_counts(), course_requirements()
// y course_prerequisite() (la lista vigente está en supabase/migrations/2026-11-25_campana_black_friday.sql).

export const LEVEL_NAMES = ['Básico', 'Intermedio', 'Avanzado'] as const;

export interface ExpertiseTrack {
  id: string;
  /** El título que se obtiene al completar los tres niveles. */
  title: string;
  /** Ids de curso por nivel: [Básico, Intermedio, Avanzado]. */
  levels: [string, string | null, string | null];
}

export const EXPERTISE_TRACKS: ExpertiseTrack[] = [
  { id: 'analista_ciberseguridad', title: 'Analista de Ciberseguridad', levels: ['cybersecurity', 'cybersecurity_intermedio', 'cybersecurity_avanzado'] },
  { id: 'investigador_cibercriminal', title: 'Investigador Cibercriminal', levels: ['cybercrime', 'cybercrime_intermedio', 'cybercrime_avanzado'] },
  { id: 'analista_cibercriminologia', title: 'Analista en Cibercriminología', levels: ['cybercriminology', 'cybercriminology_intermedio', 'cybercriminology_avanzado'] },
  { id: 'especialista_poscuantica', title: 'Especialista en Criptografía Poscuántica', levels: ['quantum_computing', null, null] },
  { id: 'perito_forense', title: 'Perito Forense Digital', levels: ['forensic_auditing', 'forensic_intermedio', 'forensic_avanzado'] },
  { id: 'especialista_ia', title: 'Especialista en IA Aplicada a la Ciberseguridad', levels: ['artificial_intelligence', 'ia_intermedio', 'ia_avanzado'] },
  { id: 'gestor_csirt', title: 'Gestor de Respuesta a Incidentes', levels: ['cert_csirt', 'csirt_intermedio', 'csirt_avanzado'] },
  { id: 'analista_cti', title: 'Analista de Inteligencia de Amenazas (CTI)', levels: ['cti_basico', 'cti_intermedio', 'cti_avanzado'] },
];

/**
 * Requisitos adicionales por ruta para abrir sus niveles Intermedio y Avanzado.
 *  · follows: hay que declarar que se siguen estas páginas (ids de QTC_ALLIANCE.follows).
 *  · openToFree: el registro gratuito también puede abrir los niveles de esta ruta.
 * Al publicar el Intermedio PQC, reflejar openToFree en can_access_course() (Supabase).
 */
export const TRACK_REQUIREMENTS: Record<string, { follows?: string[]; openToFree?: boolean }> = {
  especialista_poscuantica: { follows: ['qtc', 'redciber'], openToFree: true },
};

/** Cursos de nivel Intermedio o Avanzado: no aparecen en el grid, solo en el mapa. */
export const LEVEL_PATHS: Record<string, { track: ExpertiseTrack; level: 1 | 2; prerequisite: string }> = {};
for (const track of EXPERTISE_TRACKS) {
  track.levels.forEach((pathId, i) => {
    if (i === 0 || !pathId) return;
    LEVEL_PATHS[pathId] = { track, level: i as 1 | 2, prerequisite: track.levels[i - 1]! };
  });
}
