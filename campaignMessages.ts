// Mensajes de ánimo de la campaña (1 dic 2026 – 31 ene 2027, hora de Colombia).
// Se muestran en el inicio de la app (CampaignMessageCard) y al final de los correos de recordatorio
// (api/_nudges.ts). Cada mensaje rige desde su fecha hasta la del siguiente. Sin imports: lo usa también el servidor.

export interface CampaignMessage { from: string; title: string; text: string }

export const CAMPAIGN_MESSAGES: CampaignMessage[] = [
  { from: '2026-12-01', title: '¡Arrancamos! Dos meses de cursos gratis', text: 'Empieza hoy con el primer módulo: cada módulo completado suma 10 puntos en el Reto.' },
  { from: '2026-12-07', title: 'La constancia gana', text: 'Un módulo al día y en una semana tienes tu badge verificable.' },
  { from: '2026-12-14', title: '¿Ya tienes tu primer badge?', text: 'Publícalo en LinkedIn (@RedCiber), X (@RedCiberSeg) o Facebook: cada red suma 50 puntos.' },
  { from: '2026-12-21', title: 'Regálate conocimiento esta Navidad', text: 'Aprovecha estos días para avanzar a tu ritmo. La plataforma sigue abierta en las fiestas.' },
  { from: '2026-12-24', title: '¡Feliz Navidad!', text: 'Gracias por aprender con nosotros. Si tienes un rato libre, un módulo más te acerca a tu badge.' },
  { from: '2026-12-26', title: 'Cierra el año con un badge', text: 'Termina 2026 con una credencial verificable en tu perfil profesional.' },
  { from: '2027-01-01', title: '¡Feliz Año Nuevo!', text: 'Empieza 2027 sumando competencias: un módulo hoy y un comentario en el muro del curso.' },
  { from: '2027-01-04', title: 'Año nuevo, nuevas competencias', text: 'Comparte en el muro lo que aprendiste: los comentarios de 80+ caracteres suman 15 puntos.' },
  { from: '2027-01-11', title: 'Vamos por la mitad del Reto', text: 'Revisa tu posición en el Top 10: ¿cuántos puntos te faltan para subir?' },
  { from: '2027-01-18', title: 'Quedan dos semanas', text: 'Si te faltan módulos, este es el momento de terminarlos y reclamar tu badge.' },
  { from: '2027-01-25', title: 'Última semana de la campaña', text: 'El 31 de enero cierran los cursos gratis. Termina tu curso y reclama tu badge.' },
  { from: '2027-01-31', title: 'Hoy es el último día', text: 'La campaña cierra esta medianoche: termina tu curso y reclama tu badge antes de que acabe el día.' },
];

const CAMPAIGN_END = Date.parse('2027-01-31T23:59:59-05:00');
const start = (m: CampaignMessage) => Date.parse(`${m.from}T00:00:00-05:00`);

/** Mensaje vigente (null fuera de la campaña). */
export function currentCampaignMessage(now = Date.now()): CampaignMessage | null {
  if (now > CAMPAIGN_END) return null;
  let current: CampaignMessage | null = null;
  for (const m of CAMPAIGN_MESSAGES) if (start(m) <= now) current = m;
  return current;
}

/** Días que quedan de campaña, contando hoy (0 al terminar). */
export const campaignDaysLeft = (now = Date.now()) => Math.max(0, Math.ceil((CAMPAIGN_END - now) / 86400000));
