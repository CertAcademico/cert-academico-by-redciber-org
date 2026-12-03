import React, { useEffect, useState } from 'react';
import { getMyShares, reportShare } from '../publicationService';
import type { ShareNetwork } from '../publicationService';
import { SOCIAL, PIONEER_HASHTAG, isCampaignOpen, QTC_ALLIANCE } from '../platform';
import { CHALLENGE_POINTS } from '../scoreboardService';

// Compartir el badge en LinkedIn, X y Facebook mencionando a RedCiber, y reportar el enlace para sumar puntos.

const NETWORKS: { id: ShareNetwork; name: string; color: string; placeholder: string }[] = [
  { id: 'linkedin', name: 'LinkedIn', color: 'bg-[#0a66c2] hover:bg-[#004182]', placeholder: 'https://www.linkedin.com/posts/…' },
  { id: 'x', name: 'X', color: 'bg-black hover:bg-slate-800 border border-slate-600', placeholder: 'https://x.com/tu_usuario/status/…' },
  { id: 'facebook', name: 'Facebook', color: 'bg-[#1877f2] hover:bg-[#0b5fcc]', placeholder: 'https://www.facebook.com/…' },
];

export const shareText = (network: ShareNetwork, title: string, link: string, pathId?: string) => {
  const base = `🎓 Terminé «${title}» en CERT Académico`;
  // Curso PQC: menciona la alianza con QTC-CO y el libro (en LinkedIn, donde se cumple el requisito del Intermedio).
  if (network === 'linkedin' && pathId === QTC_ALLIANCE.courseId) {
    return `${base} by ${SOCIAL.linkedin.handle} en alianza con @${QTC_ALLIANCE.name} (${QTC_ALLIANCE.short}) y gané un badge verificable en Criptografía Poscuántica. Recomiendo el libro «${QTC_ALLIANCE.book.title}». Verifícalo aquí: ${link} ${PIONEER_HASHTAG} #PQC #Ciberseguridad`;
  }
  if (network === 'x') return `${base} de ${SOCIAL.x.handle} y gané un badge verificable. ¡Súmate gratis hasta el 31 de enero! ${PIONEER_HASHTAG} #Ciberseguridad`;
  if (network === 'facebook') return `${base} de la ${SOCIAL.facebook.handle} y gané un badge verificable. Verifícalo aquí: ${link} ${PIONEER_HASHTAG} #Ciberseguridad`;
  return `${base} by ${SOCIAL.linkedin.handle} y gané un badge verificable. Lo que más me sirvió: … Verifícalo aquí: ${link} ${PIONEER_HASHTAG} #Ciberseguridad`;
};

const shareUrl = (network: ShareNetwork, title: string, link: string) => {
  if (network === 'x') return `https://x.com/intent/post?text=${encodeURIComponent(shareText('x', title, link))}&url=${encodeURIComponent(link)}`;
  if (network === 'facebook') return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`;
};

const ShareBadgePanel: React.FC<{ pathId: string; title: string; link: string }> = ({ pathId, title, link }) => {
  const [done, setDone] = useState<Partial<Record<ShareNetwork, string>>>({});
  const [active, setActive] = useState<ShareNetwork>('linkedin');
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { getMyShares(pathId).then(setDone); }, [pathId]);

  const net = NETWORKS.find(n => n.id === active)!;
  const text = shareText(active, title, link, pathId);
  const challenge = isCampaignOpen();

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* el texto sigue visible */ }
  };

  const send = async () => {
    setBusy(true); setMsg(null);
    try {
      await reportShare(pathId, active, url);
      setDone(d => ({ ...d, [active]: new Date().toISOString() }));
      setUrl('');
      setMsg({ ok: true, text: challenge ? `¡Gracias por compartir! Sumaste ${CHALLENGE_POINTS.publication} puntos en el Reto del Muro.` : '¡Gracias por compartir!' });
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-8 rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4 md:p-5" aria-labelledby="share-title">
      <h3 id="share-title" className="font-bold text-white">📣 Compártelo y etiquétanos</h3>
      <p className="text-sm text-slate-300 mt-1">
        Cuéntalo en tus redes y menciona a <strong className="text-white">{SOCIAL.linkedin.handle}</strong> en LinkedIn, <strong className="text-white">{SOCIAL.x.handle}</strong> en X
        o a la <strong className="text-white">{SOCIAL.facebook.handle}</strong> en Facebook.
        {pathId === QTC_ALLIANCE.courseId && <> En LinkedIn menciona también a <a href={QTC_ALLIANCE.follows[0].url} target="_blank" rel="noopener noreferrer" className="font-bold text-fuchsia-200 underline">{QTC_ALLIANCE.name}</a>: publicar este badge es requisito del nivel Intermedio de PQC.</>}
        {challenge && <> Cada red suma <strong className="text-amber-300">{CHALLENGE_POINTS.publication} puntos</strong> en el Reto del Muro.</>}
      </p>

      <div className="mt-3 flex gap-1 bg-slate-800 rounded-xl p-1" role="tablist" aria-label="Red social">
        {NETWORKS.map(n => (
          <button key={n.id} type="button" role="tab" aria-selected={active === n.id} onClick={() => { setActive(n.id); setMsg(null); setUrl(''); }}
            className={`flex-1 rounded-lg px-2 py-2 text-sm font-bold ${active === n.id ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'}`}>
            {done[n.id] ? '✅ ' : ''}{n.name}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 text-sm [&>*]:min-w-0">
        <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
          <p className="font-bold">1. Copia el texto (agrega lo que más te sirvió)</p>
          <p className="mt-2 text-slate-300 whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-bold">{copied ? '✓ Copiado' : '📋 Copiar texto'}</button>
            <a href={shareUrl(active, title, link)} target="_blank" rel="noopener noreferrer" className={`px-3 py-1.5 rounded-lg text-white text-xs font-bold ${net.color}`}>
              2. Publicar en {net.name} ↗
            </a>
            {SOCIAL[active].url && (
              <a href={SOCIAL[active].url} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg border border-slate-600 text-slate-200 text-xs font-bold hover:border-slate-400">{active === 'facebook' ? 'Buscar la página en Facebook' : `Seguir a ${SOCIAL[active].handle}`} ↗</a>
            )}
          </div>
          {active !== 'x' && (
            <p className="mt-2 text-xs text-slate-400">
              {active === 'facebook' && <>Búscanos en Facebook como «{SOCIAL.facebook.handle}». </>}Para que la mención funcione, escribe «@» y elige {active === 'linkedin' ? SOCIAL.linkedin.handle.slice(1) : 'la página'} de la lista que aparece{active === 'facebook' ? ', o publícalo en el grupo' : ''}.
            </p>
          )}
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
          <label htmlFor="share-url" className="font-bold">3. Pega el enlace de tu publicación {done[active] && <span className="text-emerald-300 font-normal">(ya reportada: puedes actualizarla)</span>}</label>
          <div className="mt-2 flex flex-col sm:flex-row gap-2">
            <input id="share-url" type="url" inputMode="url" value={url} onChange={e => setUrl(e.target.value)} placeholder={net.placeholder}
              className="flex-1 min-w-0 bg-slate-950 border border-slate-600 rounded-lg px-3 py-2 text-slate-100" />
            <button type="button" onClick={send} disabled={busy || !url.trim()} className="rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black font-bold px-4 py-2">
              {busy ? 'Guardando…' : 'Reportar'}
            </button>
          </div>
          {msg && <p className={`mt-2 text-xs ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
          <p className="mt-2 text-[11px] text-slate-500">La publicación debe ser pública y mostrar este badge. El equipo revisa los enlaces y anula los que no correspondan.</p>
        </div>
      </div>
    </section>
  );
};

export default ShareBadgePanel;
