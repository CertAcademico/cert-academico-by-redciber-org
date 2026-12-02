import React, { useEffect, useState } from 'react';
import type { LearningPaths } from '../types';
import { getAdminStats } from '../scoreboardService';
import type { AdminStats } from '../scoreboardService';
import { cleanCourseTitle } from './Credential';

const ROLE_LABELS: Record<string, string> = {
  free_student: 'Registro gratuito', student: 'EAN · Hacking Ético', cti_student: 'CTI',
  law_student: 'Prueba Digital', insurance_student: 'Antisuplantación · Seguros', pharmacy_student: 'Droguistas · IA',
  cert_student: 'CERTs/CSIRTs', auditor: 'Auditor', teacher: 'Docente', tutor: 'Tutor', admin: 'Admin',
};

/** Barras horizontales de una sola serie: un solo tono, el valor escrito en texto al lado (sin leyenda). */
const Bars: React.FC<{ rows: { label: string; value: number; hint?: string }[]; unit?: string }> = ({ rows, unit = '' }) => {
  const max = Math.max(1, ...rows.map(r => r.value));
  return (
    <ul className="space-y-1.5">
      {rows.map(r => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] sm:grid-cols-[minmax(0,14rem)_1fr_auto] items-center gap-2 text-sm"
          title={`${r.label}: ${r.value.toLocaleString('es-CO')}${unit}${r.hint ? ` · ${r.hint}` : ''}`}>
          <span className="truncate text-slate-300">{r.label}</span>
          <span className="h-3 rounded-r bg-slate-800">
            <span className="block h-full rounded-r bg-sky-500" style={{ width: `${Math.max(r.value > 0 ? 2 : 0, (r.value / max) * 100)}%` }} />
          </span>
          <span className="w-16 text-right tabular-nums text-slate-100">{r.value.toLocaleString('es-CO')}{unit}</span>
        </li>
      ))}
    </ul>
  );
};

const Box: React.FC<{ title: string; note?: string; children: React.ReactNode }> = ({ title, note, children }) => (
  <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
    <h3 className="font-semibold text-white">{title}</h3>
    {note && <p className="text-xs text-slate-400 mb-3">{note}</p>}
    <div className={note ? '' : 'mt-3'}>{children}</div>
  </div>
);

/** Estadísticas de la campaña para el administrador (Panel Docente). Sin correos ni datos personales. */
const CampaignStatsPanel: React.FC<{ paths: LearningPaths }> = ({ paths }) => {
  const [stats, setStats] = useState<AdminStats | null | undefined>(undefined);
  const [open, setOpen] = useState(true);

  useEffect(() => { getAdminStats().then(setStats); }, []);

  const title = (id: string) => (paths[id] ? cleanCourseTitle(paths[id].title) : id);
  const weekLabel = (w: string) => `Semana del ${new Date(`${w}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}`;

  return (
    <div className="bg-slate-800/50 rounded-2xl p-4 md:p-6 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">📈 Estadísticas de la campaña</h2>
        <button onClick={() => setOpen(o => !o)} aria-expanded={open} className="text-sm text-sky-300 hover:underline">{open ? 'Ocultar' : 'Mostrar'}</button>
      </div>
      {open && (stats === undefined ? (
        <p className="text-slate-400 text-sm mt-3">Cargando…</p>
      ) : stats === null ? (
        <p className="text-rose-300 text-sm mt-3">No se pudieron cargar. ¿Ya se corrió la migración 2026-12-03?</p>
      ) : (
        <>
          <p className="text-slate-400 text-sm mb-4">{stats.participants} personas con puntos en el Reto del Muro. Pase el cursor sobre una barra para ver el detalle.</p>
          <div className="grid lg:grid-cols-2 gap-4">
            <Box title="Registros por semana" note="Desde el 1 de noviembre, sin contar docentes ni administradores.">
              <Bars rows={stats.signups_by_week.map(s => ({ label: weekLabel(s.week), value: s.n }))} />
            </Box>
            <Box title="Personas por tipo de usuario">
              <Bars rows={stats.by_role.map(r => ({ label: ROLE_LABELS[r.role] ?? r.role, value: r.n }))} />
            </Box>

            {(Object.entries(stats.funnel) as [string, AdminStats["funnel"][string]][]).map(([path, steps]) => {
              const first = steps.find(s => s.n > 0)?.n ?? 0;
              const last = steps[steps.length - 1]?.n ?? 0;
              return (
                <Box key={path} title={`Embudo · ${title(path)}`}
                  note={first ? `Llegan al último módulo ${Math.round((last / first) * 100)} % de quienes completan el primero. La barra que más cae marca dónde se van.` : 'Nadie ha completado módulos todavía.'}>
                  <Bars rows={steps.map(s => ({ label: `Módulo ${s.module}${s.rating ? ` · ★ ${s.rating}` : ''}`, value: s.n, hint: [first ? `${Math.round((s.n / first) * 100)} % del primero` : '', s.ratings ? `${s.ratings} valoraciones, promedio ${s.rating}` : ''].filter(Boolean).join(' · ') || undefined }))} />
                </Box>
              );
            })}

            <Box title="Publicaciones del badge por canal" note="LinkedIn, X, Facebook y Muro de logros (sin las anuladas).">
              {!stats.shares?.length ? <p className="text-sm text-slate-400">Nadie ha compartido todavía.</p> : (
                <Bars rows={stats.shares.map(s => ({ label: ({ linkedin: 'LinkedIn', x: 'X', facebook: 'Facebook', muro: 'Muro de logros' } as Record<string, string>)[s.network] ?? s.network, value: s.n }))} />
              )}
            </Box>

            <Box title="Participación en los muros" note="Desde el 1 de diciembre. Detalle: autores, últimos 7 días y destacados.">
              {stats.walls.length === 0 ? <p className="text-sm text-slate-400">Todavía no hay comentarios. Fije una pregunta de la semana en cada muro para empezar.</p> : (
                <Bars rows={stats.walls.map(w => ({ label: title(w.path), value: w.posts, hint: `${w.authors} autores · ${w.last7} en 7 días · ${w.featured} ⭐` }))} />
              )}
            </Box>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="text-left font-semibold text-white mb-2">Avance por curso</caption>
              <thead className="text-slate-400 text-xs uppercase">
                <tr>
                  <th className="text-left py-2 pr-3">Curso</th>
                  <th className="text-right py-2 px-3">Empezaron</th>
                  <th className="text-right py-2 px-3">Módulos promedio</th>
                  <th className="text-right py-2 px-3">Badges</th>
                  <th className="text-right py-2 px-3">Nota promedio</th>
                  <th className="text-right py-2 pl-3">Valoración</th>
                </tr>
              </thead>
              <tbody>
                {stats.courses.map(c => (
                  <tr key={c.path} className="border-t border-slate-700/60">
                    <td className="py-1.5 pr-3 text-slate-200">{title(c.path)}</td>
                    <td className="py-1.5 px-3 text-right tabular-nums">{c.started}</td>
                    <td className="py-1.5 px-3 text-right tabular-nums">{c.avg_modules}{c.total_modules ? ` / ${c.total_modules}` : ''}</td>
                    <td className="py-1.5 px-3 text-right tabular-nums">{c.badges}</td>
                    <td className="py-1.5 px-3 text-right tabular-nums">{c.avg_score != null ? `${c.avg_score} %` : '—'}</td>
                    <td className="py-1.5 pl-3 text-right tabular-nums">{c.avg_rating != null ? `★ ${c.avg_rating} (${c.ratings})` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/60 p-4">
            <h3 className="font-semibold text-white">💡 Lo que dicen los estudiantes de los módulos</h3>
            <p className="text-xs text-slate-400 mb-3">Últimos comentarios de la valoración por módulo. Úselos para mejorar los contenidos: priorice los módulos con menos estrellas y donde más cae el embudo.</p>
            {!stats.feedback?.length ? <p className="text-sm text-slate-400">Todavía no hay comentarios.</p> : (
              <ul className="space-y-2 text-sm">
                {stats.feedback.map((f, i) => (
                  <li key={i} className="rounded-lg bg-slate-800/60 px-3 py-2">
                    <p className="text-xs text-slate-400">{title(f.path)} · Módulo {f.module} · <span className="text-amber-300">{'★'.repeat(f.rating)}</span><span className="text-slate-600">{'★'.repeat(5 - f.rating)}</span> · {f.name}</p>
                    <p className="text-slate-200 mt-0.5">{f.comment}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ))}
    </div>
  );
};

export default CampaignStatsPanel;
