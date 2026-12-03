import { supabase } from './supabaseClient';

// Declaración «Ya sigo estas páginas de LinkedIn» (requisito de rutas como la de Criptografía Poscuántica).
// LinkedIn no permite comprobar quién sigue una página: el usuario lo declara y queda registrado con la fecha
// (migración 2026-12-07_alianza_qtc_pqc.sql). Si la migración aún no está aplicada, se guarda en este navegador.

const localKey = (userId: string, trackId: string) => `follows:${userId}:${trackId}`;

export async function getFollowDeclaration(userId: string, trackId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('follow_declarations')
    .select('track_id')
    .eq('user_id', userId)
    .eq('track_id', trackId)
    .maybeSingle();
  if (!error) return !!data || localStorage.getItem(localKey(userId, trackId)) === '1';
  return localStorage.getItem(localKey(userId, trackId)) === '1';
}

export async function declareFollows(userId: string, trackId: string, pages: string[]): Promise<void> {
  const { error } = await supabase.rpc('declare_follows', { p_track: trackId, p_pages: pages });
  // Sin la migración aplicada queda solo la copia local; cualquier otro error se informa.
  if (error && !/function|schema cache/i.test(error.message || '')) {
    throw new Error('No se pudo guardar. Intenta de nuevo en un momento.');
  }
  localStorage.setItem(localKey(userId, trackId), '1');
}
