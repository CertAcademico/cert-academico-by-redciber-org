import type { VercelRequest, VercelResponse } from '@vercel/node';
import { COURSE_TITLES } from './_courses.js';
import { SITE_URL } from './_nudges.js';

// Enlace corto para compartir un badge: /v/CÓDIGO (rewrite en vercel.json).
// Devuelve HTML con la vista previa (Open Graph) para LinkedIn, X, Facebook y WhatsApp y redirige de inmediato
// a la página de verificación de la app. La imagen es la del curso: materiales/og/<curso>.jpg (1200×627).
// Los datos salen de verify_certificate (la misma consulta pública de la verificación: nombre, curso y fecha).

const BRAND = 'CERT Académico by RedCiber.org';
const CODE_RE = /^[A-Z0-9-]{4,40}$/i;
const EXTRA_TITLES: Record<string, string> = {
  ruta_completa: 'Ruta de Ciberseguridad: de Fundamentos a CERTs y CSIRTs',
  pionero: 'Reto Pionero 2026',
};

interface Cert { code: string; recipient_name: string; path_id: string; issued_at: string }

async function findCert(code: string): Promise<Cert | null> {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key || !CODE_RE.test(code)) return null;
  const r = await fetch(`${url}/rest/v1/rpc/verify_certificate`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_code: code }),
  });
  if (!r.ok) return null;
  const rows = (await r.json()) as Cert[];
  return rows[0] ?? null;
}

const titleFor = (pathId: string) =>
  COURSE_TITLES[pathId] ?? EXTRA_TITLES[pathId]
  ?? (pathId.startsWith('cert_csirt') ? 'CERTs y CSIRTs' : pathId.startsWith('prueba_digital') ? 'Prueba Digital para Abogados' : 'Credencial verificable');

const dateEs = (iso: string) =>
  new Date(iso).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' });

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const ogImage = (cert: Cert | null) =>
  `${SITE_URL}/materiales/og/${cert && COURSE_TITLES[cert.path_id] ? cert.path_id : '_generico'}.jpg`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const code = String(req.query.c ?? '').trim().toUpperCase();
  const cert = await findCert(code).catch(() => null);

  const target = CODE_RE.test(code) ? `${SITE_URL}/app/?verificar=${encodeURIComponent(code)}` : `${SITE_URL}/app/`;
  const ogTitle = cert ? `${cert.recipient_name} obtuvo el badge «${titleFor(cert.path_id)}»` : `Verificación de credenciales · ${BRAND}`;
  const ogDesc = cert
    ? `Credencial verificable emitida por ${BRAND} el ${dateEs(cert.issued_at)}. Código ${cert.code}.`
    : `Verifica badges y certificados emitidos por ${BRAND}.`;
  const image = ogImage(cert);
  const self = `${SITE_URL}/v/${encodeURIComponent(code)}`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600');
  res.status(200).send(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(ogTitle)}</title>
<meta name="description" content="${esc(ogDesc)}">
<link rel="canonical" href="${esc(self)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(BRAND)}">
<meta property="og:locale" content="es_CO">
<meta property="og:url" content="${esc(self)}">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(ogDesc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="627">
<meta property="og:image:alt" content="${esc(ogTitle)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@RedCiberSeg">
<meta name="twitter:title" content="${esc(ogTitle)}">
<meta name="twitter:description" content="${esc(ogDesc)}">
<meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body style="background:#0f172a;color:#e2e8f0;font-family:Arial,sans-serif;padding:32px">
<p><a href="${esc(target)}" style="color:#7dd3fc">Ver la credencial</a></p>
<script>location.replace(${JSON.stringify(target)});</script>
</body></html>`);
}
