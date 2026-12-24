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
        @keyframes aqua-drift-slow {
          0% { transform: translateX(0); }
          50% { transform: translateX(-4%); }
          100% { transform: translateX(0); }
        }
        @keyframes aqua-drift-reverse {
          0% { transform: translateX(-3%); }
          50% { transform: translateX(3%); }
          100% { transform: translateX(-3%); }
        }
        @keyframes aqua-grid-drift {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(24px, 24px, 0); }
        }
        @media (prefers-reduced-motion: no-preference) {
          .aqua-wave-1 { animation: aqua-drift-slow 22s ease-in-out infinite; }
          .aqua-wave-2 { animation: aqua-drift-reverse 28s ease-in-out infinite; }
          .aqua-grid-motion { animation: aqua-grid-drift 20s linear infinite; }
        }
      `}</style>

      {/* Faint Animated Telemetry Dot/Grid Drift */}
      <svg
        aria-hidden="true"
        className="aqua-grid-motion pointer-events-none absolute -inset-6 h-[calc(100%+3rem)] w-[calc(100%+3rem)] text-sky-200/50"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="aqua-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#aqua-dots)" />
      </svg>

      {/* Drifting SVG Water-Contour Ribbons + Horizon */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="aqua-wave-2 pointer-events-none absolute -left-[4%] bottom-0 h-52 w-[108%] text-sky-200/45"
      >
        <path
          fill="currentColor"
          d="M0,160L80,144C160,128,320,96,480,106.7C640,117,800,171,960,176C1120,181,1280,139,1360,117.3L1440,96L1440,220L1360,220C1280,220,1120,220,960,220C800,220,640,220,480,220C320,220,160,220,80,220L0,220Z"
        />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="aqua-wave-1 pointer-events-none absolute -left-[4%] bottom-0 h-44 w-[108%] text-sky-100/85"
      >
        <path
          fill="currentColor"
          d="M0,128L60,138.7C120,149,240,171,360,165.3C480,160,600,128,720,117.3C840,107,960,117,1080,133.3C1200,149,1320,171,1380,181.3L1440,192L1440,220L1380,220C1320,220,1200,220,1080,220C960,220,840,220,720,220C600,220,480,220,360,220C240,220,120,220,60,220L0,220Z"
        />
      </svg>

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
