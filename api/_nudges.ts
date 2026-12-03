import { COURSE_TITLES } from './_courses.js';
import { currentCampaignMessage } from '../campaignMessages.js';

// Textos de los recordatorios. Cada correo: saludo, 1–2 frases, un botón y el enlace de baja.
export type Segment = 'reclamar' | 'casi' | 'publicar' | 'enfriado' | 'sin_empezar';
export const SEGMENTS: Segment[] = ['reclamar', 'casi', 'publicar', 'enfriado', 'sin_empezar'];

export interface NudgeTarget {
  name: string;
  segment: Segment;
  path_id: string | null;
  done: number | null;
  total: number | null;
}

export const SITE_URL = (process.env.SITE_URL || 'https://redciber.certacademico.app').replace(/\/$/, '');
const CAMPAIGN_END = Date.parse('2027-02-01T05:00:00Z'); // 31 ene 2027, fin del día en Colombia

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const firstName = (name: string) => {
  const n = (name || '').trim().split(/\s+/)[0] || '';
  return !n || n.includes('@') ? '' : n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

interface Content { subject: string; lines: string[]; cta: string; url: string }

export function nudgeContent(t: NudgeTarget): Content {
  const course = (t.path_id && COURSE_TITLES[t.path_id]) || 'tu curso';
  const app = `${SITE_URL}/app/`;
  const courseUrl = t.path_id ? `${app}?topic=${encodeURIComponent(t.path_id)}` : app;
  const left = Math.max((t.total ?? 0) - (t.done ?? 0), 0);
  const campaign = Date.now() < CAMPAIGN_END;

  switch (t.segment) {
    case 'reclamar':
      return {
        subject: `Tu badge de «${course}» te está esperando`,
        lines: [
          `Terminaste todos los módulos de «${course}». Solo falta un clic para emitir tu badge verificable.`,
          campaign ? 'Además, el badge suma 100 puntos en el Reto de la comunidad.' : 'Puedes compartirlo en LinkedIn con su enlace de verificación.',
        ],
        cta: 'Obtener mi badge',
        url: app,
      };
    case 'casi':
      return {
        subject: `Te ${left === 1 ? 'falta 1 módulo' : `faltan ${left} módulos`} para tu badge`,
        lines: [
          `Vas en ${t.done} de ${t.total} módulos de «${course}». Estás a ${plural(left, 'módulo', 'módulos')} de tu badge verificable.`,
          'Retoma justo donde quedaste.',
        ],
        cta: 'Continuar el curso',
        url: courseUrl,
      };
    case 'publicar':
      return {
        subject: 'Comparte tu badge y suma hasta 150 puntos',
        lines: [
          `¡Felicitaciones por tu badge de «${course}»! Compártelo en LinkedIn, X o Facebook y etiquétanos: @RedCiber en LinkedIn y @RedCiberSeg en X.`,
          campaign ? 'Cada red donde lo publiques suma 50 puntos en el Reto.' : 'Así otros profesionales pueden verificarlo.',
        ],
        cta: 'Compartir mi badge',
        url: app,
      };
    case 'enfriado':
      return {
        subject: `Retoma «${course}» donde lo dejaste`,
        lines: [
          `Llevas ${t.done} de ${t.total} módulos de «${course}». Te faltan ${plural(left, 'módulo', 'módulos')} para tu badge verificable.`,
          'Hoy es un buen día para avanzar uno más: retomas justo donde quedaste.',
        ],
        cta: 'Retomar el curso',
        url: courseUrl,
      };
    case 'sin_empezar':
    default:
      return {
        subject: 'Tu primer badge empieza con un módulo',
        lines: [
          'Ya tienes tu cuenta en CERT Académico, pero aún no has empezado ningún curso.',
          campaign
            ? 'Los cursos «IA y Ciberseguridad para Droguerías» y «Antisuplantación de Identidad en el Sector Asegurador» están abiertos gratis hasta el 31 de enero, y cada uno da un badge verificable.'
            : 'Al terminar cada curso obtienes un badge verificable.',
        ],
        cta: 'Empezar ahora',
        url: app,
      };
  }
}

export function renderEmail(t: NudgeTarget, unsubscribeUrl: string) {
  const c = nudgeContent(t);
  const hi = firstName(t.name) ? `Hola, ${firstName(t.name)}:` : 'Hola:';
  const footer = 'Recibes este correo porque estás registrado en CERT Académico by RedCiber.org.';
  const week = currentCampaignMessage();
  const html = `<!doctype html><html lang="es"><body style="margin:0;padding:0;background:#f1f5f9">
<div style="max-width:560px;margin:0 auto;padding:24px 16px;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
  <div style="background:#ffffff;border-radius:12px;padding:28px 24px">
    <p style="margin:0 0 16px;font-size:13px;font-weight:bold;letter-spacing:.08em;color:#0369a1;text-transform:uppercase">CERT Académico · RedCiber.org</p>
    <p style="margin:0 0 12px;font-size:16px">${esc(hi)}</p>
    ${c.lines.map(l => `<p style="margin:0 0 12px;font-size:16px;line-height:1.5">${esc(l)}</p>`).join('\n    ')}
    <p style="margin:24px 0 8px"><a href="${esc(c.url)}" style="display:inline-block;background:#0369a1;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:12px 22px;border-radius:8px">${esc(c.cta)}</a></p>
    ${week ? `<p style="margin:20px 0 0;padding:12px 14px;background:#f0f9ff;border-radius:8px;font-size:14px;line-height:1.5;color:#0c4a6e"><strong>${esc(week.title)}.</strong> ${esc(week.text)}</p>` : ''}
  </div>
  <p style="margin:16px 8px 0;font-size:12px;line-height:1.5;color:#64748b">${esc(footer)}
    <a href="${esc(unsubscribeUrl)}" style="color:#64748b">Dejar de recibir recordatorios</a>.</p>
</div></body></html>`;
  const text = [hi, '', ...c.lines, '', `${c.cta}: ${c.url}`, ...(week ? ['', `${week.title}. ${week.text}`] : []), '', '—', footer, `Dejar de recibir recordatorios: ${unsubscribeUrl}`].join('\n');
  return { subject: c.subject, html, text };
}

export const unsubscribeUrl = (token: string) => `${SITE_URL}/api/unsubscribe?t=${encodeURIComponent(token)}`;
