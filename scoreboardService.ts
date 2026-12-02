import { supabase } from './supabaseClient';

// Reto del Muro (1 dic 2026 – 31 ene 2027). Los puntos los calcula el servidor:
// supabase/migrations/2026-12-02_reto_muro_scoreboard.sql (challenge_points).

export const CHALLENGE_POINTS = { module: 10, badge: 100, publication: 50, comment: 15, featured: 30, rating: 5 };
export const CHALLENGE_MIN_CHARS = 80;
export const CHALLENGE_DAILY_COMMENTS = 3;

export interface MyPoints {
  points: number;
  modules: number;
  badges: number;
  publications: number;
  comments: number;
  featured: number;
  position: number | null;
  participants: number;
  pointsToNext: number | null;
  hidden: boolean;
  totalComments: number;
  ratings: number;
}

export interface ScoreRow {
  position: number;
  name: string;
  points: number;
  badges: number;
  comments: number;
  isMe: boolean;
}

export interface ChallengeStats {
  learners: number;
  modulesDone: number;
  badges: number;
  comments: number;
  badgeGoal: number;
}

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export async function getMyPoints(): Promise<MyPoints | null> {
  const { data, error } = await supabase.rpc('my_challenge_points');
  const r = (data as Record<string, unknown>[] | null)?.[0];
  if (error || !r) return null;
  return {
    points: num(r.points),
    modules: num(r.modules),
    badges: num(r.badges),
    publications: num(r.publications),
    comments: num(r.comments),
    featured: num(r.featured),
    position: r.rank_position === null ? null : num(r.rank_position),
    participants: num(r.participants),
    pointsToNext: r.points_to_next === null ? null : num(r.points_to_next),
    hidden: !!r.hidden,
    totalComments: num(r.total_comments),
    ratings: num(r.ratings),
  };
}

export async function getScoreboard(): Promise<ScoreRow[]> {
  const { data, error } = await supabase.rpc('challenge_scoreboard');
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(r => ({
    position: num(r.rank_position),
    name: String(r.display_name ?? 'Participante'),
    points: num(r.points),
    badges: num(r.badges),
    comments: num(r.comments),
    isMe: !!r.is_me,
  }));
}

export async function getChallengeStats(): Promise<ChallengeStats | null> {
  const { data, error } = await supabase.rpc('challenge_stats');
  const r = (data as Record<string, unknown>[] | null)?.[0];
  if (error || !r) return null;
  return {
    learners: num(r.learners),
    modulesDone: num(r.modules_done),
    badges: num(r.badges),
    comments: num(r.comments),
    badgeGoal: num(r.badge_goal) || 500,
  };
}

export async function setScoreboardHidden(hidden: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_scoreboard_hidden', { p_hidden: hidden });
  if (error) throw new Error('No se pudo guardar tu preferencia.');
}

export interface AdminStats {
  signups_by_week: { week: string; n: number }[];
  by_role: { role: string; n: number }[];
  courses: { path: string; started: number; avg_modules: number; total_modules: number | null; badges: number; avg_score?: number | null; avg_rating?: number | null; ratings?: number }[];
  funnel: Record<string, { module: number; n: number; rating?: number | null; ratings?: number }[]>;
  shares?: { network: string; n: number }[];
  feedback?: { path: string; module: number; rating: number; comment: string; name: string; at: string }[];
  walls: { path: string; posts: number; authors: number; last7: number; featured: number }[];
  participants: number;
}

/** Solo administrador (lo valida el servidor). */
export async function getAdminStats(): Promise<AdminStats | null> {
  const { data, error } = await supabase.rpc('challenge_admin_stats');
  if (error || !data) return null;
  return data as AdminStats;
}

// ── Recordatorios por correo (panel del administrador) ──
export type NudgeSegment = 'reclamar' | 'casi' | 'publicar' | 'enfriado' | 'sin_empezar';
export interface NudgeStats {
  enabled: boolean;
  daily_max: number;
  unsubscribed: number;
  last_sent: string | null;
  sent_today: number;
  segments: Partial<Record<NudgeSegment, number>>;
  results: Partial<Record<NudgeSegment, { sent: number; errors: number; returned: number; badges: number }>>;
}

export async function getNudgeStats(): Promise<NudgeStats | null> {
  const { data, error } = await supabase.rpc('nudge_admin_stats');
  if (error || !data) return null;
  return data as NudgeStats;
}

export async function setNudgeSettings(enabled: boolean | null, dailyMax: number | null): Promise<void> {
  const { error } = await supabase.rpc('set_nudge_settings', { p_enabled: enabled, p_daily_max: dailyMax });
  if (error) throw new Error(error.message);
}

/** Envía al administrador una muestra de cada recordatorio (no se registra). */
export async function sendNudgeTest(): Promise<{ sent: number; to: string }> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('No hay sesión activa.');
  const res = await fetch('/api/send-nudges', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ test: true }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'No se pudo enviar la prueba.');
  return json;
}
