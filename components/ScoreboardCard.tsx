import React, { useEffect, useState } from 'react';
import {
  getMyPoints, getScoreboard, getChallengeStats, setScoreboardHidden,
  CHALLENGE_POINTS, CHALLENGE_MIN_CHARS, CHALLENGE_DAILY_COMMENTS,
} from '../scoreboardService';
import type { MyPoints, ScoreRow, ChallengeStats } from '../scoreboardService';

const MEDALS = ['🥇', '🥈', '🥉'];

/** Reto del Muro: mis puntos, Top 10, insignias de participación y estadísticas de la campaña. */
const ScoreboardCard: React.FC = () => {
  const [me, setMe] = useState<MyPoints | null>(null);
  const [rows, setRows] = useState<ScoreRow[] | null>(null);
  const [stats, setStats] = useState<ChallengeStats | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = () => {
    getMyPoints().then(setMe);
    getScoreboard().then(setRows);
    getChallengeStats().then(setStats);
  };
  useEffect(load, []);

  const toggleHidden = async () => {
    if (!me) return;
    setSaving(true);
    try { await setScoreboardHidden(!me.hidden); load(); }
    catch (err) { alert((err as Error).message); }
    finally { setSaving(false); }
  };

  const chips = me ? [
    { on: me.totalComments >= 1, icon: '🗣️', label: 'Primer comentario' },
    { on: me.totalComments >= 10, icon: '💬', label: 'Conversador (10 comentarios)' },
    { on: me.featured >= 1, icon: '⭐', label: 'Aporte destacado' },
    { on: me.publications >= 1, icon: '📣', label: 'Badge publicado' },
    { on: me.publications >= 3, icon: '🌐', label: 'Embajador (3 redes)' },
    { on: me.ratings >= 5, icon: '🧭', label: 'Crítico constructivo (5 valoraciones)' },
  ] : [];

  const goalPct = stats ? Math.min(100, Math.round((stats.badges / stats.badgeGoal) * 100)) : 0;

  return (
    <section className="mb-8 rounded-2xl border border-sky-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/40 p-5 md:p-6" aria-labelledby="reto-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-sky-300">🏆 Reto del Muro · hasta el 31 de enero</p>
          <h2 id="reto-title" className="mt-1 text-xl md:text-2xl font-black text-white">Aprende, comenta y sube en el scoreboard</h2>
          <p className="mt-1 text-sm text-slate-300 max-w-2xl">
            Cada módulo, badge y comentario útil en el muro de tus cursos suma puntos. El Top 10 al cierre recibe el badge <strong className="text-white">Top 10 Campaña</strong> y una mención en la página.
          </p>
        </div>
        <button type="button" onClick={() => setShowRules(s => !s)} aria-expanded={showRules} className="text-sm font-bold text-sky-300 hover:text-sky-200">
          {showRules ? 'Ocultar reglas ▲' : '¿Cómo sumo puntos? ▼'}
        </button>
      </div>

      {showRules && (
        <ul className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
          {[
            ['📘', `${CHALLENGE_POINTS.module} por módulo terminado`],
            ['🏅', `${CHALLENGE_POINTS.badge} por badge ganado`],
            ['📣', `${CHALLENGE_POINTS.publication} por cada red donde compartas tu badge (LinkedIn @RedCiber, X @RedCiberSeg, Facebook)`],
            ['💬', `${CHALLENGE_POINTS.comment} por comentario de ${CHALLENGE_MIN_CHARS}+ caracteres (máx. ${CHALLENGE_DAILY_COMMENTS} al día)`],
            ['⭐', `+${CHALLENGE_POINTS.featured} si el docente lo destaca`],
            ['★', `${CHALLENGE_POINTS.rating} por valorar cada módulo que termines`],
          ].map(([i, t]) => (
            <li key={t} className="flex gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-200"><span aria-hidden="true">{i}</span>{t}</li>
          ))}
          <li className="sm:col-span-2 lg:col-span-3 text-xs text-slate-400">
            Para compartir, abre tu badge en «Mis logros» y usa «Compártelo y etiquétanos». Cuentan los badges, publicaciones, valoraciones y comentarios desde el 1 de diciembre, y los módulos de los cursos de la campaña. Comenta para aportar: preguntas, casos que hayas visto, dudas o respuestas a otros. Los mensajes vacíos o repetidos se eliminan.
          </li>
        </ul>
      )}

      <div className="mt-5 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-4">
        {/* Mis puntos */}
        <div className="rounded-2xl border border-slate-700 bg-slate-950/60 p-4">
          {me === null ? (
            <p className="text-sm text-slate-400">Tus puntos aparecerán aquí cuando empieces.</p>
          ) : (
            <>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-widest text-slate-400">Tus puntos</p>
                  <p className="text-4xl font-black text-sky-300 tabular-nums">{me.points}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-widest text-slate-400">Posición</p>
                  <p className="text-2xl font-black text-white tabular-nums">{me.position ? `#${me.position}` : '—'}<span className="text-sm font-normal text-slate-400"> de {me.participants}</span></p>
                </div>
              </div>
              <p className="mt-2 text-sm text-slate-300">
                {me.points === 0
                  ? `Empieza con un comentario de ${CHALLENGE_MIN_CHARS} caracteres o más en el muro de tu curso: son ${CHALLENGE_POINTS.comment} puntos.`
                  : me.pointsToNext !== null
                    ? `Te faltan ${me.pointsToNext} puntos para subir un puesto. Un comentario útil vale ${CHALLENGE_POINTS.comment}.`
                    : '¡Vas de primero! Sigue comentando para mantenerte.'}
              </p>
              <dl className="mt-3 grid grid-cols-3 sm:grid-cols-5 gap-1 text-center text-xs">
                {[['Módulos', me.modules], ['Badges', me.badges], ['Publicados', me.publications], ['Comentarios', me.comments], ['Destacados', me.featured]].map(([k, v]) => (
                  <div key={k as string} className="rounded-lg bg-slate-800/70 py-2">
                    <dd className="text-base font-bold text-white tabular-nums">{v}</dd>
                    <dt className="text-[10px] text-slate-400">{k}</dt>
                  </div>
                ))}
              </dl>
              <ul className="mt-3 flex flex-wrap gap-2" aria-label="Insignias de participación">
                {chips.map(c => (
                  <li key={c.label} className={`rounded-full px-3 py-1 text-xs border ${c.on ? 'border-amber-400/50 bg-amber-400/10 text-amber-100' : 'border-slate-700 text-slate-500'}`}>
                    <span aria-hidden="true">{c.on ? c.icon : '🔒'}</span> {c.label}
                  </li>
                ))}
              </ul>
              <label className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                <input type="checkbox" checked={!me.hidden} disabled={saving} onChange={toggleHidden} />
                Mostrar mi nombre corto en el Top 10
              </label>
            </>
          )}
        </div>

        {/* Top 10 */}
        <div className="rounded-2xl border border-slate-700 bg-slate-950/60 p-4">
          <p className="text-sm font-bold text-white mb-2">Top 10</p>
          {rows === null ? (
            <p className="text-sm text-slate-400">Cargando…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-400">Nadie ha sumado puntos todavía. ¡El primer puesto está libre! 🚀</p>
          ) : (
            <ol className="space-y-1">
              {rows.map((r, i) => (
                <li key={`${r.position}-${r.name}-${i}`} className={`flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm ${r.isMe ? 'bg-sky-500/15 border border-sky-500/40' : 'bg-slate-800/50'}`}>
                  <span className="w-7 text-center font-bold text-slate-300">{MEDALS[r.position - 1] ?? r.position}</span>
                  <span className="flex-1 truncate text-slate-100">{r.name}{r.isMe && <span className="text-sky-300"> (tú)</span>}</span>
                  <span className="hidden sm:inline text-xs text-slate-400">🏅 {r.badges} · 💬 {r.comments}</span>
                  <span className="w-14 text-right font-bold tabular-nums text-sky-200">{r.points}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      {/* Estadísticas de la campaña */}
      {stats && (
        <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950/40 p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
            {[['👥', stats.learners, 'personas aprendiendo'], ['📘', stats.modulesDone, 'módulos completados'], ['🏅', stats.badges, 'badges en la campaña'], ['💬', stats.comments, 'comentarios en los muros']].map(([i, v, l]) => (
              <div key={l as string}>
                <p className="text-2xl font-black text-white tabular-nums"><span aria-hidden="true">{i} </span>{(v as number).toLocaleString('es-CO')}</p>
                <p className="text-xs text-slate-400">{l}</p>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Meta de la comunidad: {stats.badgeGoal} badges antes del 31 de enero</span>
              <span className="tabular-nums">{goalPct} %</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={goalPct} aria-label="Avance hacia la meta de badges">
              <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-amber-400" style={{ width: `${goalPct}%` }} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default ScoreboardCard;
