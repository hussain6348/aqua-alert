import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import AquaAlertHome from './pages/AquaAlertHome';
import ReportIssue from './pages/ReportIssue';

const Admin = React.lazy(() => import('./pages/Admin').then((m) => ({ default: m.Admin })));
const AdminLogin = React.lazy(() => import('./components/AdminLogin').then((m) => ({ default: m.AdminLogin })));

export default function App() {
  return (
    <ErrorBoundary>
      <React.Suspense
        fallback={
          <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
            Loading Aqua Alert...
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<AquaAlertHome />} />
          <Route path="/report" element={<ReportIssue />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/login" element={<AdminLogin onLogin={() => {}} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </React.Suspense>
    </ErrorBoundary>
  );
}
