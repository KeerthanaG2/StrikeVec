import type { User, TokenResponse, PlayerCard, CoachInfo, Session, UploadResponse } from './types';

const BASE = 'http://localhost:8000';

export const getToken   = () => localStorage.getItem('sv_access');
export const getRefresh = () => localStorage.getItem('sv_refresh');
export const setTokens  = (a: string, r: string) => {
  localStorage.setItem('sv_access', a);
  localStorage.setItem('sv_refresh', r);
};
export const clearTokens = () => {
  localStorage.removeItem('sv_access');
  localStorage.removeItem('sv_refresh');
};

async function http<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getToken();
  const isForm = opts.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(!isForm ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

/* ── Auth ─────────────────────────────────────────────────── */
export const apiSignup = (body: object) =>
  http<TokenResponse>('/auth/signup', { method: 'POST', body: JSON.stringify(body) });

export const apiLogin = (email: string, password: string) =>
  http<TokenResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });

export const apiLogout = () =>
  http('/auth/logout', { method: 'POST', body: JSON.stringify({ refresh_token: getRefresh() }) });

export const apiMe = () => http<User>('/auth/me');

export const apiUpdateProfile = (body: object) =>
  http<User>('/profile', { method: 'PATCH', body: JSON.stringify(body) });

/* ── Coaches ──────────────────────────────────────────────── */
export const apiListCoaches = () => http<CoachInfo[]>('/coaches');

/* ── Coach dashboard ──────────────────────────────────────── */
export const apiCoachPlayers  = () => http<PlayerCard[]>('/coach/players');
export const apiCoachSessions = () => http<any[]>('/coach/sessions');

/* ── Player dashboard ─────────────────────────────────────── */
export const apiPlayerCoach    = () => http<{ coach: CoachInfo | null }>('/player/coach');
export const apiPlayerSessions = () => http<Session[]>('/player/sessions');

/* ── Upload ───────────────────────────────────────────────── */
export const apiUploadSession = (file: File) => {
  const fd = new FormData();
  fd.append('file', file);

  const userStr = localStorage.getItem('sv_user');
  const user = userStr ? JSON.parse(userStr) : null;
  const playerId = user?.id;

  if (!playerId) throw new Error("Player ID not found. Please re-login.");

  return http<UploadResponse>(`/upload/session?player_id=${playerId}`, { 
    method: 'POST', body: fd 
  });
};
