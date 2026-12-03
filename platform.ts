// Configuración del registro gratuito, la política de datos y los certificados.
// Si cambias FREE_ROUTE o el número de módulos de un curso, actualiza también
// free_route() y course_module_counts() en supabase/migrations/2026-10-22_*.sql.

export const BRAND = 'CERT Académico by RedCiber.org';

/** Campaña de registro gratuito (22 oct – 3 nov 2026): los 7 cursos iniciales, en orden; cada uno se desbloquea al terminar el anterior. */
export const FREE_ROUTE = [
  'cybersecurity',
  'cybercrime',
  'cybercriminology',
  'quantum_computing',
  'forensic_auditing',
  'artificial_intelligence',
  'cert_csirt',
];

/**
 * Campaña «Black Friday… pero gratis» (hasta el 31 ene 2027). Mientras dure, el registro gratuito
 * está abierto y cualquier usuario registrado puede estudiar, además de los cursos de su rol, los dos
 * cursos especiales (CAMPAIGN_OPEN_COURSES). Debe coincidir con campaign_open() y can_access_course()
 * en supabase/migrations/2026-11-25_campana_black_friday.sql y 2026-12-01_campana_dos_cursos.sql.
 */
export const CAMPAIGN_UNTIL = '2027-01-31T23:59:59-05:00';
export const isCampaignOpen = (now = Date.now()) => now <= Date.parse(CAMPAIGN_UNTIL);

/** Cursos especiales que la campaña abre a todos los registrados: Droguerías y Antisuplantación (seguros). */
export const CAMPAIGN_OPEN_COURSES = ['ia_farmacias', 'antisuplantacion_seguros'];

/** Reto Pionero: badge especial para quien publique primero su badge (lo otorga el administrador). */
export const PIONEER_BADGE_ID = 'pionero_2026';
export const PIONEER_HASHTAG = '#CERTAcadémico';

/** Último momento para registrarse gratis (hora de Colombia). Debe coincidir con handle_new_user(). */
export const REGISTRATION_DEADLINE = CAMPAIGN_UNTIL;

export const isRegistrationOpen = (now = Date.now()) => now <= Date.parse(REGISTRATION_DEADLINE);

/**
 * Registro con código de un evento (conferencia de antisuplantación y taller de IA para droguistas).
 * Cada código y su fecha límite se validan en handle_new_user()
 * (supabase/migrations/2026-11-23_curso_ia_farmacias.sql); acá solo la fecha más lejana, para mostrar el campo.
 */
export const EVENT_REGISTRATION_DEADLINE = '2027-01-31T23:59:59-05:00';
export const isEventRegistrationOpen = (now = Date.now()) => now <= Date.parse(EVENT_REGISTRATION_DEADLINE);

/** Logos de aliados por curso (co-marca en la tarjeta, el encabezado y el certificado). */
export const PARTNER_LOGOS: Record<string, { src: string; alt: string; label: string }> = {
  quantum_computing: { src: '/materiales/marca/aliados/qtc-co-icono.png', alt: 'Quantum Think Centre Colombia (QTC-CO)', label: 'En alianza con QTC-CO' },
};

/**
 * Alianza con Quantum Think Centre Colombia (QTC-CO) para la ruta de Criptografía Poscuántica (PQC).
 * Promueve también los conceptos del libro «Del Bit al Qubit». Se muestra en la portada, en el curso
 * quantum_computing y en el mapa de expertise. Para abrir el nivel Intermedio de la ruta hay que seguir
 * ambas páginas de LinkedIn (declaración del usuario, ver followService.ts) y publicar el badge del Básico.
 */
export const QTC_ALLIANCE = {
  name: 'Quantum Think Centre Colombia',
  short: 'QTC-CO',
  url: 'https://quantumthinkcentre.org/',
  /** Logo completo para fondos oscuros (el ícono para etiquetas está en PARTNER_LOGOS). */
  logo: '/materiales/marca/aliados/qtc-co-oscuro.png',
  /** Curso que la alianza promociona (Básico de la ruta «Especialista en Criptografía Poscuántica»). */
  courseId: 'quantum_computing',
  trackId: 'especialista_poscuantica',
  book: {
    title: 'Del Bit al Qubit',
    url: 'https://www.amazon.ca/Del-Bit-Qubit-Inteligencia-Cu%C3%A1ntica-ebook/dp/B0G4QKDHKZ',
  },
  /** Páginas que hay que seguir para abrir el nivel Intermedio PQC. */
  follows: [
    { id: 'qtc', name: 'Quantum Think Centre Colombia (QTC-CO)', url: 'https://www.linkedin.com/company/quantum-think-centre-colombia-qtc-co' },
    { id: 'redciber', name: 'RedCiber', url: 'https://www.linkedin.com/company/redciber' },
  ],
} as const;

/** Versión de la política que acepta quien se registra (se guarda con su consentimiento). */
export const POLICY_VERSION = '2026-10-24';

/**
 * Datos del Responsable del Tratamiento (Ley 1581 de 2012, art. 17 y Decreto 1074 de 2015).
 * COMPLETAR antes de difundir el registro: se muestran en la política publicada.
 */
export const DATA_CONTROLLER = {
  name: 'RedCiber.org',
  legalId: '', // NIT o documento de identificación
  address: '', // Domicilio y ciudad
  email: '', // Correo para consultas y reclamos sobre datos personales
  phone: '', // Opcional
};

export const appUrl = (query = '') => `${window.location.origin}${import.meta.env.BASE_URL}${query}`;

/**
 * Redes de RedCiber para compartir badges y logros (Reto del Muro). Las menciones van en el texto sugerido;
 * los enlaces «Seguir» solo se muestran si hay URL.
 */
export const SOCIAL = {
  linkedin: { handle: '@RedCiber', url: 'https://www.linkedin.com/company/redciber/' },
  x: { handle: '@RedCiberSeg', url: 'https://x.com/RedCiberSeg' },
  // Facebook: sin enlace directo; se busca por el nombre.
  facebook: { handle: 'Red de Investigación Cibercrimen - Ciberseguridad y Cibercriminología', url: 'https://www.facebook.com/search/top/?q=Red%20de%20Investigaci%C3%B3n%20Cibercrimen%20-%20Ciberseguridad%20y%20Cibercriminolog%C3%ADa' },
};
