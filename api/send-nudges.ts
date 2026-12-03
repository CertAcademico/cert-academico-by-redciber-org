import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAdmin, serviceClient } from './_shared.js';
import { renderEmail, unsubscribeUrl, SEGMENTS, type NudgeTarget, type Segment } from './_nudges.js';

// Recordatorios por correo (Resend).
//  · GET desde el cron diario de Vercel (Authorization: Bearer CRON_SECRET): envía el lote del día.
//  · POST de un administrador con { test: true }: le envía a él una muestra de cada mensaje (no se registra).
// Variables en Vercel: RESEND_API_KEY, NUDGE_FROM («CERT Académico <recordatorios@dominio-verificado>»),
// CRON_SECRET y, opcional, NUDGE_REPLY_TO. Sin RESEND_API_KEY solo calcula el lote (simulación).

interface Candidate extends NudgeTarget { user_id: string; email: string; token: string }

const RESEND = 'https://api.resend.com/emails/batch';
const BATCH = 50;

async function sendBatch(messages: object[]): Promise<{ ok: boolean; error?: string }> {
  const r = await fetch(RESEND, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(messages),
  });
  if (r.ok) return { ok: true };
  const body = await r.text().catch(() => '');
  return { ok: false, error: `Resend ${r.status}: ${body.slice(0, 300)}` };
}

function message(to: string, t: NudgeTarget, token: string, test = false) {
  const unsub = unsubscribeUrl(token);
  const { subject, html, text } = renderEmail(t, unsub);
  return {
    from: process.env.NUDGE_FROM,
    to: [to],
    ...(process.env.NUDGE_REPLY_TO ? { reply_to: process.env.NUDGE_REPLY_TO } : {}),
    subject: test ? `[Prueba · ${t.segment}] ${subject}` : subject,
    html,
    text,
    headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
  };
}

// Resultado del lote diario en los logs de Vercel (Logs → /api/send-nudges), una línea JSON por ejecución.
function finish(res: VercelResponse, status: number, body: Record<string, unknown>) {
  const line = JSON.stringify({ event: 'send-nudges', status, ...body, at: new Date().toISOString() });
  if (status >= 400) console.error(line); else console.log(line);
  res.status(status).json(body);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const configured = !!process.env.RESEND_API_KEY && !!process.env.NUDGE_FROM;

  // Muestra para el administrador.
  if (req.method === 'POST') {
    const adminId = await requireAdmin(req, res);
    if (!adminId) return;
    if (!configured) { res.status(400).json({ error: 'Falta configurar RESEND_API_KEY y NUDGE_FROM en Vercel.' }); return; }
    const { data: me } = await serviceClient().from('profiles').select('name, email').eq('id', adminId).single();
    if (!me?.email) { res.status(400).json({ error: 'No se encontró tu correo.' }); return; }
    const sample = (segment: Segment): NudgeTarget => ({
      name: me.name, segment,
      path_id: segment === 'sin_empezar' ? null : 'ia_farmacias',
      done: segment === 'casi' ? 4 : segment === 'enfriado' ? 2 : null,
      total: segment === 'casi' || segment === 'enfriado' ? 6 : null,
    });
    const result = await sendBatch(SEGMENTS.map(s => message(me.email, sample(s), '00000000-0000-0000-0000-000000000000', true)));
    res.status(result.ok ? 200 : 502).json(result.ok ? { sent: SEGMENTS.length, to: me.email } : { error: result.error });
    return;
  }

  // Lote diario: solo el cron.
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    res.status(401).json({ error: 'No autorizado.' });
    return;
  }

  const db = serviceClient();
  const { data: settings } = await db.from('nudge_settings').select('enabled, daily_max').eq('id', 1).single();
  if (!settings?.enabled) { finish(res, 200, { skipped: 'pausado' }); return; }

  const since = new Date(Date.now() - 20 * 3600 * 1000).toISOString();
  const { count: sentToday } = await db.from('nudge_log').select('id', { count: 'exact', head: true }).eq('ok', true).gte('sent_at', since);
  const limit = Math.max(settings.daily_max - (sentToday ?? 0), 0);
  if (!limit) { finish(res, 200, { skipped: 'tope diario alcanzado', sentToday: sentToday ?? 0 }); return; }

  const { data, error } = await db.rpc('nudge_candidates', { p_limit: limit });
  if (error) { finish(res, 500, { error: error.message }); return; }
  const list = (data ?? []) as Candidate[];
  const bySegment = list.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.segment]: (acc[c.segment] ?? 0) + 1 }), {});

  if (!configured) { finish(res, 200, { dryRun: true, wouldSend: list.length, bySegment }); return; }

  let sent = 0, failed = 0;
  const errors: string[] = [];
  for (let i = 0; i < list.length; i += BATCH) {
    const chunk = list.slice(i, i + BATCH);
    const result = await sendBatch(chunk.map(c => message(c.email, c, c.token)));
    await db.from('nudge_log').insert(chunk.map(c => ({
      user_id: c.user_id, segment: c.segment, path_id: c.path_id, ok: result.ok, error: result.error ?? null,
    })));
    if (result.ok) sent += chunk.length; else { failed += chunk.length; if (result.error) errors.push(result.error); }
    if (i + BATCH < list.length) await new Promise(r => setTimeout(r, 600)); // Resend: 2 solicitudes/segundo
  }
  finish(res, 200, { sent, failed, bySegment, candidates: list.length, ...(errors.length ? { errors: errors.slice(0, 3) } : {}) });
}
