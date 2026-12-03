import React, { useEffect, useState } from 'react';
import { verifyCertificate, ROUTE_CERTIFICATE_ID, ROUTE_CERTIFICATE_TITLE } from '../certificateService';
import type { Certificate } from '../certificateService';
import { fetchLearningPaths } from '../api';
import { BadgeSvg, CertificateSheet, cleanCourseTitle } from './Credential';
import { BRAND, isCampaignOpen } from '../platform';
import type { LearningPath } from '../types';
import { MILESTONES } from '../milestones';

/** Página pública: /app/?verificar=CÓDIGO. Muestra nombre, curso y fecha; nunca el correo. */
const VerifyView: React.FC<{ code: string }> = ({ code }) => {
  const [state, setState] = useState<'loading' | 'valid' | 'invalid'>('loading');
  const [cert, setCert] = useState<Certificate | null>(null);
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState<LearningPath | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([verifyCertificate(code), fetchLearningPaths()]).then(([c, paths]) => {
      if (cancelled) return;
      if (!c) { setState('invalid'); return; }
      setCert(c);
      setCourse(paths[c.pathId] ?? null);
      setTitle(c.pathId === ROUTE_CERTIFICATE_ID ? ROUTE_CERTIFICATE_TITLE : MILESTONES[c.pathId]?.title ?? cleanCourseTitle(paths[c.pathId]?.title ?? c.pathId));
      setState('valid');
    });
    return () => { cancelled = true; };
  }, [code]);

  useEffect(() => {
    if (state === 'valid' && cert) document.title = `${cert.recipientName} · ${title} · Credencial verificada`;
  }, [state, cert, title]);

  const modules = course?.modules.map(m => m.title.replace(/^((M[óo]dulo|Sesi[óo]n)\s*)?\d+\s*[:·.)—-]\s*/i, '')) ?? [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-gray-900 text-white p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <p className="text-center text-slate-400 text-sm mb-6">{BRAND} · Verificación de credenciales</p>
        {state === 'loading' && <p className="text-center text-slate-400">Verificando…</p>}
        {state === 'invalid' && (
          <div className="max-w-md mx-auto text-center bg-rose-500/10 border border-rose-500/30 rounded-2xl p-6">
            <p className="text-3xl mb-2">❌</p>
            <p className="font-bold text-lg mb-1">Credencial no encontrada</p>
            <p className="text-slate-300 text-sm">El código <span className="font-mono">{code}</span> no corresponde a ningún badge o certificado emitido por {BRAND}.</p>
          </div>
        )}
        {state === 'valid' && cert && (
          <>
            <div className="flex flex-col md:flex-row items-center gap-6 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-6 mb-6">
              <BadgeSvg pathId={cert.pathId} title={title} year={new Date(cert.issuedAt).getFullYear().toString()} size={160} />
              <div>
                <p className="text-emerald-300 font-bold text-lg mb-2">✅ Credencial válida</p>
                <p className="text-slate-200"><span className="text-slate-400">Titular:</span> {cert.recipientName}</p>
                <p className="text-slate-200"><span className="text-slate-400">Curso:</span> {title}</p>
                <p className="text-slate-200">
                  <span className="text-slate-400">Emitida:</span>{' '}
                  {new Date(cert.issuedAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' })}
                </p>
                <p className="text-slate-200"><span className="text-slate-400">Código:</span> <span className="font-mono">{cert.code}</span></p>
              </div>
            </div>
            {course && (
              <section className="mb-6 rounded-2xl border border-slate-700 bg-slate-900/60 p-6" aria-labelledby="acredita">
                <h2 id="acredita" className="text-lg font-bold text-white">Qué acredita esta credencial</h2>
                <p className="mt-2 text-slate-300">{course.description}</p>
                {modules.length > 0 && (
                  <>
                    <p className="mt-4 text-sm font-semibold text-slate-200">Completó los {modules.length} módulos del curso:</p>
                    <ol className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2 list-decimal list-inside text-sm text-slate-300">
                      {modules.map((m, i) => <li key={i} className="[overflow-wrap:anywhere]">{m}</li>)}
                    </ol>
                  </>
                )}
              </section>
            )}
            <CertificateSheet cert={cert} title={title} />
          </>
        )}
        {state !== 'loading' && (
          <aside className="mt-8 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-6 text-center print:hidden">
            <p className="text-lg font-bold text-white">¿Quieres tu propio badge verificable?</p>
            <p className="mt-1 text-slate-300">
              {isCampaignOpen()
                ? 'Cursos de ciberseguridad gratuitos hasta el 31 de enero, con badge al terminar.'
                : 'Cursos de ciberseguridad con badge verificable al terminar.'}
            </p>
            <a href="/" className="mt-4 inline-block rounded-xl bg-sky-500 px-5 py-2.5 font-bold text-slate-950 hover:bg-sky-400">Ver los cursos</a>
          </aside>
        )}
      </div>
    </div>
  );
};

export default VerifyView;
