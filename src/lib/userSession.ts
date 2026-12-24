export type UserRole = 'guest' | 'google' | 'admin';

export interface UserSession {
  role: UserRole;
  name: string;
  email: string | null;
  preferred_zone: string | null;
}

const SESSION_KEY = 'aqua_alert_session';
const GUEST_REPORTS_KEY = 'aqua_alert_guest_report_ids';

export function getStoredSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.role) return parsed as UserSession;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: UserSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export async function loginAsGuest(): Promise<UserSession> {
  const res = await fetch('/api/me', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'guest' }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Guest login failed');
  }
  saveStoredSession(data.session);
  return data.session;
}

export async function loginWithGoogleCredential(credential: string): Promise<UserSession> {
  const res = await fetch('/api/me', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'google', credential }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Google sign-in failed');
  }
  saveStoredSession(data.session);
  return data.session;
}

export async function updatePreferredZone(session: UserSession, zone: string): Promise<UserSession> {
  if (session.role === 'google' && session.email) {
    await fetch('/api/me', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'zone', email: session.email, preferred_zone: zone }),
    });
  }
  const updated: UserSession = { ...session, preferred_zone: zone };
  saveStoredSession(updated);
  return updated;
}

export async function signOutSession() {
  saveStoredSession(null);
  try {
    await fetch('/api/me', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
  } catch {
    // ignore
  }
}

export function saveGuestReportId(id: number) {
  if (!Number.isFinite(id) || id <= 0) return;
  try {
    const existing = getGuestReportIds();
    if (!existing.includes(id)) {
      localStorage.setItem(GUEST_REPORTS_KEY, JSON.stringify([id, ...existing].slice(0, 50)));
    }
  } catch {
    // ignore
  }
}

export function getGuestReportIds(): number[] {
  try {
    const raw = localStorage.getItem(GUEST_REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number' && n > 0) : [];
  } catch {
    return [];
  }
}
