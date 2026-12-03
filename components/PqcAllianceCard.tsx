import React, { useEffect, useState } from 'react';
import { QTC_ALLIANCE } from '../platform';
import { getFollowDeclaration, declareFollows } from '../followService';
import { getMyPublications } from '../publicationService';

// Alianza con Quantum Think Centre Colombia (QTC-CO) en el curso de Criptografía Poscuántica:
// presenta la alianza y el libro, y lista los requisitos para el nivel Intermedio PQC
// (terminar el Básico, seguir QTC-CO y RedCiber en LinkedIn y publicar el badge).

interface Props {
  userId: string;
  /** El Básico está terminado (badge disponible para publicar). */
  courseDone: boolean;
}

const Step: React.FC<{ done: boolean; children: React.ReactNode }> = ({ done, children }) => (
  <li className="flex items-start gap-2">
    <span className={`mt-0.5 shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${done ? 'bg-emerald-500 text-slate-950' : 'border border-slate-500 text-slate-400'}`} aria-hidden="true">
      {done ? '✓' : ''}
    </span>
    <span className={done ? 'text-slate-300' : 'text-slate-200'}>{children}<span className="sr-only">{done ? ' (cumplido)' : ' (pendiente)'}</span></span>
  </li>
);

const PqcAllianceCard: React.FC<Props> = ({ userId, courseDone }) => {
  const [follows, setFollows] = useState(false);
  const [badgePublished, setBadgePublished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getFollowDeclaration(userId, QTC_ALLIANCE.trackId).then(setFollows).catch(() => undefined);
    getMyPublications(userId)
      .then(p => setBadgePublished(!!p[QTC_ALLIANCE.courseId] && !p[QTC_ALLIANCE.courseId].revoked))
      .catch(() => undefined);
  }, [userId]);

  const declare = async () => {
    setBusy(true); setError('');
    try {
      await declareFollows(userId, QTC_ALLIANCE.trackId, QTC_ALLIANCE.follows.map(f => f.id));
      setFollows(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-6 rounded-2xl border border-fuchsia-500/30 bg-fuchsia-500/5 p-5 md:p-6" aria-labelledby="alianza-qtc">
      <div className="flex items-center gap-4">
        <a href={QTC_ALLIANCE.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
          <img src={QTC_ALLIANCE.logo} alt={`${QTC_ALLIANCE.name} (${QTC_ALLIANCE.short})`} className="w-20 h-20 md:w-24 md:h-24 rounded-xl" />
        </a>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-fuchsia-300">Alianza académica</p>
          <h2 id="alianza-qtc" className="mt-1 text-lg md:text-xl font-bold text-white">
            RedCiber.org × {QTC_ALLIANCE.name} ({QTC_ALLIANCE.short})
          </h2>
        </div>
      </div>
      <p className="mt-2 text-sm text-slate-300 leading-relaxed">
        Este curso de Criptografía Poscuántica (PQC) es abierto a todo el mundo (con registro gratuito) y se ofrece en alianza con{' '}
        <a href={QTC_ALLIANCE.url} target="_blank" rel="noopener noreferrer" className="text-fuchsia-300 underline hover:text-fuchsia-200">{QTC_ALLIANCE.name}</a>,
        centro de pensamiento colombiano en computación cuántica, criptografía poscuántica y educación cuántica. La alianza promueve
        también los conceptos del libro{' '}
        <a href={QTC_ALLIANCE.book.url} target="_blank" rel="noopener noreferrer" className="text-fuchsia-300 underline hover:text-fuchsia-200">«{QTC_ALLIANCE.book.title}»</a>:
        del bit clásico al qubit, la amenaza cuántica a la criptografía actual y la inteligencia cuántica.
      </p>

      <div className="mt-5 rounded-xl border border-slate-700 bg-slate-900/60 p-4">
        <h3 className="text-sm font-bold text-white">Para abrir el nivel Intermedio de PQC (próximamente)</h3>
        <ol className="mt-3 space-y-2 text-sm">
          <Step done={courseDone}>Termina este curso (nivel Básico) y pide tu badge en «Mis logros».</Step>
          <Step done={follows}>
            Sigue en LinkedIn a{' '}
            {QTC_ALLIANCE.follows.map((f, i) => (
              <React.Fragment key={f.id}>
                {i > 0 && ' y a '}
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-sky-300 underline hover:text-sky-200">{f.name}</a>
              </React.Fragment>
            ))}.
          </Step>
          <Step done={badgePublished}>Publica tu badge de este curso (en LinkedIn o en el Muro de logros).</Step>
        </ol>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {QTC_ALLIANCE.follows.map(f => (
            <a key={f.id} href={f.url} target="_blank" rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#0a66c2] hover:bg-[#004182] text-white text-xs font-bold">
              Seguir a {f.id === 'qtc' ? QTC_ALLIANCE.short : 'RedCiber'} en LinkedIn ↗
            </a>
          ))}
          {follows ? (
            <span className="text-xs font-semibold text-emerald-300">✓ Declaraste que sigues ambas páginas</span>
          ) : (
            <button onClick={declare} disabled={busy}
              className="px-3 py-1.5 rounded-lg border border-emerald-500/60 text-emerald-200 text-xs font-bold hover:border-emerald-300 disabled:opacity-50">
              {busy ? 'Guardando…' : 'Ya sigo ambas páginas'}
            </button>
          )}
        </div>
        {error && <p className="mt-2 text-xs text-red-300" role="alert">{error}</p>}
      </div>
    </section>
  );
};

export default PqcAllianceCard;
