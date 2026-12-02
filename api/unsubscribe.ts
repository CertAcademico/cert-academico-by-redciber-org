import type { VercelRequest, VercelResponse } from '@vercel/node';
import { serviceClient } from './_shared.js';

// Baja de los recordatorios. GET muestra una confirmación (los antivirus de correo abren los enlaces,
// así que la baja no ocurre solo con abrirlo); POST la aplica, también desde el botón «Cancelar
// suscripción» del cliente de correo (List-Unsubscribe-Post).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const page = (title: string, body: string) => `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;background:#0f172a;color:#e2e8f0;font-family:Arial,Helvetica,sans-serif">
<main style="max-width:480px;margin:64px auto;padding:0 16px">
<h1 style="font-size:22px;margin:0 0 12px">${title}</h1>${body}
<p style="margin-top:24px"><a href="/app/" style="color:#7dd3fc">Ir a CERT Académico</a></p></main></body></html>`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const token = String(req.query.t ?? '');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (!UUID.test(token)) {
    res.status(400).send(page('Enlace no válido', '<p>Este enlace de baja no es válido o está incompleto.</p>'));
    return;
  }

  if (req.method === 'POST') {
    const { data, error } = await serviceClient()
      .from('email_prefs')
      .update({ unsubscribed_at: new Date().toISOString() })
      .eq('token', token)
      .is('unsubscribed_at', null)
      .select('user_id');
    if (error) { res.status(500).send(page('No se pudo completar', '<p>Inténtalo de nuevo en unos minutos.</p>')); return; }
    res.status(200).send(page('Listo', `<p>${data?.length ? 'Ya no recibirás' : 'Ya no estabas recibiendo'} recordatorios por correo. Seguirás recibiendo solo los correos de tu cuenta, como el cambio de contraseña.</p>`));
    return;
  }

  res.status(200).send(page('¿Dejar de recibir recordatorios?',
    `<p>Te escribimos como máximo una vez cada 5 días para ayudarte a terminar tus cursos.</p>
<form method="post" action="/api/unsubscribe?t=${token}">
<button type="submit" style="background:#e11d48;color:#fff;border:0;border-radius:8px;padding:12px 20px;font-size:16px;font-weight:bold;cursor:pointer">Sí, dejar de recibirlos</button></form>`));
}
