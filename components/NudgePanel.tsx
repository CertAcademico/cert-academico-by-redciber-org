import React, { useEffect, useState } from 'react';
import { getNudgeStats, setNudgeSettings, sendNudgeTest } from '../scoreboardService';
import type { NudgeSegment, NudgeStats } from '../scoreboardService';

const SEGMENTS: { id: NudgeSegment; label: string; rule: string }[] = [
  { id: 'reclamar', label: 'Reclamar badge', rule: 'Terminó el curso y no ha pedido el badge' },
  { id: 'casi', label: 'Casi lo logra', rule: 'Le faltan 1–2 módulos · 2+ días sin entrar' },
  { id: 'publicar', label: 'Publicar badge', rule: 'Tiene badge y no lo ha compartido' },
  { id: 'enfriado', label: 'Se enfrió', rule: 'Le faltan 3+ módulos · 7+ días sin entrar' },
  { id: 'sin_empezar', label: 'Sin empezar', rule: 'Registro gratuito · 3+ días sin completar un módulo' },
];

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)} %` : '—');

/** Recordatorios por correo: segmentos de hoy, envíos y resultados. Panel Docente, solo administrador. */
const NudgePanel: React.FC = () => {
  const [stats, setStats] = useState<NudgeStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => getNudgeStats().then(s => { setStats(s); setLoading(false); });
  useEffect(() => { load(); }, []);

  const toggle = async () => {
    if (!stats) return;
    setBusy(true); setError(''); setMsg('');
    try { await setNudgeSettings(!stats.enabled, null); await load(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  const test = async () => {
    setBusy(true); setError(''); setMsg('');
    try { const r = await sendNudgeTest(); setMsg(`Se enviaron ${r.sent} correos de muestra a ${r.to}.`); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  if (loading) return null;
  if (!stats) {
    return (
      <section className="mb-8 rounded-2xl border border-slate-700 bg-slate-800/40 p-5 text-sm text-slate-300">
        <h2 className="text-lg font-bold text-white">✉️ Recordatorios por correo</h2>
        <p className="mt-1">Falta correr la migración <code>2026-12-06_recordatorios_correo.sql</code> en Supabase.</p>
      </section>
    );
  }

  const lastSent = stats.last_sent ? new Date(stats.last_sent).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : 'aún no se ha enviado ninguno';

  return (
    <section className="mb-8 rounded-2xl border border-slate-700 bg-slate-800/40 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">✉️ Recordatorios por correo</h2>
          <p className="text-sm text-slate-400">
            Salen solos cada día a las 9:00 a. m. (hora de Colombia), máximo {stats.daily_max} por día y 1 por persona cada 5 días.
            Último envío: {lastSent} · hoy: {stats.sent_today} · dados de baja: {stats.unsubscribed}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={test} disabled={busy}
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-slate-400 disabled:opacity-50">
            Enviarme una muestra
          </button>
          <button type="button" onClick={toggle} disabled={busy}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 ${stats.enabled ? 'bg-rose-700 hover:bg-rose-600' : 'bg-emerald-700 hover:bg-emerald-600'}`}>
            {stats.enabled ? 'Pausar envíos' : 'Reanudar envíos'}
          </button>
        </div>
      </div>
      {!stats.enabled && <p className="mt-3 text-sm font-semibold text-amber-300">⏸ Envíos en pausa.</p>}
      {msg && <p className="mt-3 text-sm text-emerald-300" role="status">{msg}</p>}
      {error && <p className="mt-3 text-sm text-rose-300" role="alert">{error}</p>}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-slate-400">
              <th className="py-2 pr-3 font-semibold">Segmento</th>
              <th className="py-2 px-3 text-right font-semibold">Personas hoy</th>
              <th className="py-2 px-3 text-right font-semibold">Enviados</th>
              <th className="py-2 px-3 text-right font-semibold" title="Volvió a entrar a un curso en los 7 días siguientes">Volvieron</th>
              <th className="py-2 pl-3 text-right font-semibold" title="Obtuvo un badge (o lo publicó) después del correo">Lograron</th>
            </tr>
          </thead>
          <tbody>
            {SEGMENTS.map(s => {
              const r = stats.results[s.id];
              const sent = r?.sent ?? 0;
              return (
                <tr key={s.id} className="border-t border-slate-700/60">
                  <td className="py-2 pr-3">
                    <span className="font-semibold text-slate-100">{s.label}</span>
                    <span className="block text-xs text-slate-400">{s.rule}</span>
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums text-slate-100">{stats.segments[s.id] ?? 0}</td>
                  <td className="py-2 px-3 text-right tabular-nums text-slate-100">
                    {sent}{r?.errors ? <span className="block text-xs text-rose-300">{r.errors} con error</span> : null}
                  </td>
                  <td className="py-2 px-3 text-right tabular-nums text-slate-100">{sent ? `${r!.returned} · ${pct(r!.returned, sent)}` : '—'}</td>
                  <td className="py-2 pl-3 text-right tabular-nums text-slate-100">{sent ? `${r!.badges} · ${pct(r!.badges, sent)}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-400">
        «Personas hoy» es cuántos están en cada situación; cada día se escribe primero a quienes están más cerca del badge.
      </p>
    </section>
  );
};

export default NudgePanel;
