import React, { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import AquaAlertHome from './pages/AquaAlertHome';
import ReportIssue from './pages/ReportIssue';
import LoginGate from './pages/LoginGate';
import AreaSelectorModal from './components/AreaSelectorModal';
import {
  getStoredSession,
  signOutSession,
  updatePreferredZone,
  UserSession,
} from './lib/userSession';

const Admin = React.lazy(() => import('./pages/Admin').then((m) => ({ default: m.Admin })));
const AdminLogin = React.lazy(() => import('./components/AdminLogin').then((m) => ({ default: m.AdminLogin })));

export default function App() {
  const [session, setSession] = useState<UserSession | null>(() => getStoredSession());
  const [showAreaModal, setShowAreaModal] = useState(false);

  async function handleSelectArea(zone: string) {
    if (!session) return;
    const updated = await updatePreferredZone(session, zone);
    setSession(updated);
    setShowAreaModal(false);
  }

  async function handleSignOut() {
    await signOutSession();
    setSession(null);
    setShowAreaModal(false);
  }

  const needsFirstArea = Boolean(session && !session.preferred_zone);

  return (
    <ErrorBoundary>
      <React.Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-600 text-sm">
            Loading Aqua Alert...
          </div>
        }
      >
        {(needsFirstArea || showAreaModal) && session && (
          <AreaSelectorModal
            currentZone={session.preferred_zone}
            onSelect={handleSelectArea}
            onClose={needsFirstArea ? undefined : () => setShowAreaModal(false)}
          />
        )}

        <Routes>
          <Route path="/admin" element={<Admin />} />
          <Route path="/login" element={<AdminLogin />} />
          <Route
            path="/"
            element={
              session ? (
                <AquaAlertHome
                  session={session}
                  onOpenAreaSelector={() => setShowAreaModal(true)}
                  onSignOut={handleSignOut}
                />
              ) : (
                <LoginGate onAuthenticated={(s) => setSession(s)} />
              )
            }
          />
          <Route
            path="/report"
            element={
              session ? (
                <ReportIssue session={session} />
              ) : (
                <LoginGate onAuthenticated={(s) => setSession(s)} />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </React.Suspense>
    </ErrorBoundary>
  );
}
