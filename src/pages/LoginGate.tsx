import React, { useState } from 'react';
import { ArrowRight, Camera, Droplets, MapPin, Radio } from 'lucide-react';
import { loginAsGuest, UserSession } from '../lib/userSession';

interface LoginGateProps {
  onAuthenticated: (session: UserSession) => void;
}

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
    <div className="relative min-h-screen overflow-hidden bg-slate-50 text-slate-900 flex flex-col justify-between">
      <style>{`
        @keyframes aquaGridDrift {
          0% { background-position: 0 0; }
          100% { background-position: 160px 80px; }
        }
        @keyframes aquaWaveShift {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .aqua-grid-bg {
          background-image: radial-gradient(rgba(2, 132, 199, 0.22) 1.5px, transparent 1.5px);
          background-size: 28px 28px;
        }
        @media (prefers-reduced-motion: no-preference) {
          .aqua-grid-bg { animation: aquaGridDrift 18s linear infinite; }
          .aqua-wave-ribbon { animation: aquaWaveShift 24s linear infinite; }
        }
      `}</style>

      {/* Visible Animated Telemetry Dot-Grid Layer */}
      <div
        aria-hidden="true"
        className="aqua-grid-bg pointer-events-none absolute inset-0 z-0"
      />

      {/* Full-Width Multi-Line SVG Wave/Contour Ribbon Layer */}
      <div
        aria-hidden="true"
        className="aqua-wave-ribbon pointer-events-none absolute inset-x-0 bottom-0 z-0 h-56 w-[200%]"
      >
        <svg
          viewBox="0 0 2880 220"
          preserveAspectRatio="none"
          className="h-full w-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0,120 C240,60 480,180 720,120 C960,60 1200,180 1440,120 C1680,60 1920,180 2160,120 C2400,60 2640,180 2880,120"
            fill="none"
            stroke="rgba(2, 132, 199, 0.16)"
            strokeWidth="2.5"
          />
          <path
            d="M0,155 C240,105 480,205 720,155 C960,105 1200,205 1440,155 C1680,105 1920,205 2160,155 C2400,105 2640,205 2880,155"
            fill="none"
            stroke="rgba(15, 23, 42, 0.08)"
            strokeWidth="2"
          />
          <path
            d="M0,185 C240,145 480,215 720,185 C960,145 1200,215 1440,185 C1680,145 1920,215 2160,185 C2400,145 2640,215 2880,185 L2880,220 L0,220 Z"
            fill="rgba(2, 132, 199, 0.08)"
          />
        </svg>
      </div>

      {/* Slim Unboxed Top Bar */}
      <header className="relative z-10 mx-auto w-full max-w-5xl px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Droplets className="h-5 w-5 text-sky-600" />
          <span className="text-sm font-bold tracking-tight text-slate-900">Aqua Alert</span>
          <span className="hidden sm:inline text-xs text-slate-400">·</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Edge Sync Online
          </span>
        </div>
        <span className="text-xs font-medium text-slate-500">Official Civic Water Portal</span>
      </header>

      {/* Left-Aligned Editorial Hero */}
      <main className="relative z-10 mx-auto w-full max-w-5xl px-6 py-12 sm:py-20">
        <div className="max-w-2xl space-y-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-700">
            Municipal Water &amp; Flood Telemetry
          </p>

          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1]">
            Track water alerts. Pin leaks. Report fast.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
            Real-time distribution alerts, mapped community reports, and restoration timelines for your neighborhood.
          </p>

          {error && (
            <p className="text-xs font-medium text-red-600">{error}</p>
          )}

          <div className="pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleGuest}
              className="inline-flex items-center gap-2.5 rounded-xl bg-sky-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition shadow-sm"
            >
              <span>{loading ? 'Entering Portal...' : 'Continue as Guest'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hairline Rule + 3-Item Horizontal Spec Strip */}
        <div className="mt-14 pt-6 border-t border-slate-200/80 space-y-3">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 text-xs font-medium text-slate-700">
            <span className="inline-flex items-center gap-2">
              <Camera className="h-3.5 w-3.5 text-sky-600" />
              R2 Photo Evidence
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-sky-600" />
              Exact Coordinates
            </span>
            <span className="inline-flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-sky-600" />
              Live Zone Feed
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Citizen session: view live feed, file reports, track submissions.
          </p>
        </div>
      </main>

      <div className="relative z-10 h-6" />
    </div>
  );
}
