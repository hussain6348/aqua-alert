import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Droplets,
  Lock,
  MapPin,
  Radio,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { loginAsGuest, UserSession } from '../lib/userSession';

interface LoginGateProps {
  onAuthenticated: (session: UserSession) => void;
}

const HIGHLIGHTS = [
  {
    title: 'R2 Photo Evidence',
    subtitle: 'Direct field image uploads',
    icon: Camera,
  },
  {
    title: 'Exact Pin Coordinates',
    subtitle: 'Interactive Leaflet mapping',
    icon: MapPin,
  },
  {
    title: 'Live Leak & Flood Feed',
    subtitle: 'Real-time Turso telemetry',
    icon: Radio,
  },
];

export default function LoginGate({ onAuthenticated }: LoginGateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleGuest() {
    setLoading(true);
    setError('');
    try {
      const session = await loginAsGuest();
      onAuthenticated(session);
    } catch (err: any) {
      setError(err?.message || 'Guest login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left/Hero Command Panel */}
        <section className="relative overflow-hidden lg:col-span-7 rounded-2xl border border-sky-900/20 bg-gradient-to-br from-slate-900 via-sky-900 to-sky-700 p-8 text-white flex flex-col justify-between shadow-sm">
          {/* Subtle SVG Hydro-Contour / Grid Overlay */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-15"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern id="aqua-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeWidth="0.75" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#aqua-grid)" />
          </svg>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 border border-white/25 backdrop-blur-xs">
                <Droplets className="h-5 w-5 text-sky-200" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">Aqua Alert</h1>
                <span className="inline-block rounded-full bg-white/10 border border-white/20 px-2.5 py-0.5 text-[11px] font-medium text-sky-100">
                  Municipal Water &amp; Flood Portal
                </span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-[11px] font-medium text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Telemetry Online · Edge Sync
            </span>
          </div>

          <div className="relative z-10 my-8 space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
              Real-Time Water, Flood &amp; Supply Command
            </h2>
            <p className="text-sm text-sky-100/90 max-w-lg leading-relaxed">
              Monitor active distribution alerts, inspect mapped incidents, and submit geo-tagged community reports.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs space-y-1.5"
                >
                  <Icon className="h-4 w-4 text-sky-200" />
                  <p className="text-xs font-semibold text-white">{item.title}</p>
                  <p className="text-[11px] text-sky-100/80">{item.subtitle}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right/Auth Panel */}
        <section className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 shadow-sm flex flex-col justify-between space-y-6">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 to-sky-700" />

          <div className="space-y-1.5 pt-1">
            <h2 className="text-xl font-bold text-slate-900">Portal Access</h2>
            <p className="text-xs text-slate-500">
              Enter as a citizen guest or sign in as an operations administrator.
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <button
              type="button"
              disabled={loading}
              onClick={handleGuest}
              className="w-full inline-flex items-center justify-between rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition shadow-xs"
            >
              <span className="inline-flex items-center gap-2">
                <UserCheck className="h-4 w-4" />
                {loading ? 'Entering Portal...' : 'Continue as Guest'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {/* Side-by-Side Role Comparison */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                <p className="text-xs font-semibold text-slate-900">Guest</p>
                <p className="text-[11px] text-slate-600 leading-snug">
                  View alerts &amp; map, submit R2 reports, claim complaints.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
                <p className="text-xs font-semibold text-slate-900">Admin</p>
                <p className="text-[11px] text-slate-600 leading-snug">
                  Publish, update, and manage official dispatch alerts.
                </p>
              </div>
            </div>

            <Link
              to="/login"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <ShieldCheck className="h-4 w-4 text-sky-600" />
              Admin Login
            </Link>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              Official Civic Water Portal
            </span>
            <span>Turso + R2</span>
          </div>
        </section>
      </div>
    </div>
  );
}
