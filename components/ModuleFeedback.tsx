import React, { useEffect, useState } from 'react';
import { getMyModuleRating, rateModule } from '../publicationService';
import { isCampaignOpen } from '../platform';

// Valoración del módulo (1–5 y comentario opcional): insumo para mejorar los contenidos.
const LABELS = ['', 'No me sirvió', 'Poco útil', 'Útil', 'Muy útil', '¡Excelente!'];

const ModuleFeedback: React.FC<{ userId: string; pathId: string; moduleIndex: number }> = ({ userId, pathId, moduleIndex }) => {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setRating(0); setComment(''); setSaved(false); setError('');
    getMyModuleRating(userId, pathId, moduleIndex).then(r => {
      if (cancelled || !r) return;
      setRating(r.rating); setComment(r.comment); setSaved(true);
    });
    return () => { cancelled = true; };
  }, [userId, pathId, moduleIndex]);

  const save = async (value = rating) => {
    if (!value) return;
    setBusy(true); setError('');
    try { await rateModule(pathId, moduleIndex, value, comment); setSaved(true); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };

  const shown = hover || rating;
  return (
    <div className="w-full sm:w-auto sm:flex-1 min-w-0 rounded-xl border border-slate-700 bg-slate-800/50 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold text-slate-200">¿Qué tan útil fue este módulo?</span>
        <span className="flex" role="radiogroup" aria-label="Valoración del módulo" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} de 5: ${LABELS[n]}`}
              onMouseEnter={() => setHover(n)} onClick={() => { setRating(n); setSaved(false); save(n); }}
              className={`text-2xl leading-none px-0.5 ${n <= shown ? 'text-amber-300' : 'text-slate-600'} hover:scale-110 transition-transform`}>
              ★
            </button>
          ))}
        </span>
        <span className="text-xs text-slate-400">{shown ? LABELS[shown] : isCampaignOpen() ? 'Suma 5 puntos en el Reto' : ''}</span>
        {saved && !busy && <span className="text-xs text-emerald-300">✓ Gracias</span>}
      </div>
      {rating > 0 && (
        <div className="mt-2 flex flex-col sm:flex-row gap-2">
          <label htmlFor={`fb-${moduleIndex}`} className="sr-only">Comentario para mejorar el módulo</label>
          <input id={`fb-${moduleIndex}`} value={comment} maxLength={400} onChange={e => { setComment(e.target.value); setSaved(false); }}
            placeholder={rating <= 3 ? '¿Qué le faltó o qué mejorarías?' : '¿Qué fue lo que más te sirvió? (opcional)'}
            className="flex-1 min-w-0 bg-slate-950 border border-slate-600 rounded-lg px-3 py-1.5 text-slate-100" />
          {!saved && comment.trim() && (
            <button type="button" onClick={() => save()} disabled={busy} className="rounded-lg bg-slate-600 hover:bg-slate-500 px-3 py-1.5 text-xs font-bold">
              {busy ? 'Guardando…' : 'Enviar comentario'}
            </button>
          )}
        </div>
      )}
      {error && <p className="mt-1 text-xs text-rose-300" role="alert">{error}</p>}
    </div>
  );
};

export default ModuleFeedback;
