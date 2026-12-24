import React, { useState } from 'react';
import { ArrowRight, Camera, Droplets, MapPin, Radio } from 'lucide-react';
import { loginAsGuest, UserSession } from '../lib/userSession';

interface LoginGateProps {
  onAuthenticated: (session: UserSession) => void;
}

const TELEMETRY_ROWS = [
  {
    label: 'Coverage',
    title: 'Sindh, Punjab & KP Zones',
    detail: 'Cascading Province → City → Area filtering',
  },
  {
    label: 'Evidence',
    title: 'Cloudflare R2 Pipeline',
    detail: 'Direct field photo uploads (JPG/PNG/WebP)',
  },
  {
    label: 'Dispatch',
    title: 'Pin-to-Report Flow',
    detail: 'Interactive Leaflet coordinates & claim tracking',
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
    <div
      className="aqua-gate relative min-h-screen overflow-hidden flex flex-col justify-between"
      style={{ backgroundColor: 'var(--aqua-bg)', color: 'var(--aqua-ink)' }}
    >
      <style>{`
        .aqua-gate {
          --aqua-bg: #f8fafc;
          --aqua-ink: #0f172a;
          --aqua-primary: #0284c7;
          --aqua-accent: #0369a1;
          --aqua-rule: rgba(15, 23, 42, 0.1);
        }
        @keyframes aquaContourDrift {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: no-preference) {
          .aqua-contour-layer {
            animation: aquaContourDrift 28s linear infinite;
          }
        }
      `}</style>

      {/* Subtle Bathymetric Contour Backdrop */}
      <div
        aria-hidden="true"
        className="aqua-contour-layer pointer-events-none absolute inset-x-0 bottom-0 z-0 h-52 w-[200%]"
      >
        <svg
          viewBox="0 0 2880 220"
          preserveAspectRatio="none"
          className="h-full w-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0,130 C240,75 480,175 720,130 C960,75 1200,175 1440,130 C1680,75 1920,175 2160,130 C2400,75 2640,175 2880,130"
            fill="none"
            stroke="rgba(2, 132, 199, 0.14)"
            strokeWidth="2"
          />
          <path
            d="M0,165 C240,120 480,205 720,165 C960,120 1200,205 1440,165 C1680,120 1920,205 2160,165 C2400,120 2640,205 2880,165"
            fill="none"
            stroke="rgba(15, 23, 42, 0.07)"
            strokeWidth="1.5"
          />
          <path
            d="M0,192 C240,160 480,215 720,192 C960,160 1200,215 1440,192 C1680,160 1920,215 2160,192 C2400,160 2640,215 2880,192 L2880,220 L0,220 Z"
            fill="rgba(2, 132, 199, 0.06)"
          />
        </svg>
      </div>

      {/* Slim Top Bar */}
      <header
        className="relative z-10 mx-auto w-full max-w-6xl px-6 py-5 flex items-center justify-between border-b"
        style={{ borderColor: 'var(--aqua-rule)' }}
      >
        <div className="flex items-center gap-3">
          <Droplets className="h-5 w-5" style={{ color: 'var(--aqua-primary)' }} />
          <span className="text-sm font-bold tracking-tight">Aqua Alert</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Edge Sync
          </span>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGuest}
          className="text-xs font-semibold hover:underline disabled:opacity-50"
          style={{ color: 'var(--aqua-accent)' }}
        >
          Continue as Guest
        </button>
      </header>

      {/* Asymmetric Hero Band */}
      <main className="relative z-10 mx-auto w-full max-w-6xl px-6 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column */}
          <div className="lg:col-span-7 space-y-6">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.18em]"
              style={{ color: 'var(--aqua-accent)' }}
            >
              Municipal Water &amp; Flood Telemetry
            </p>

            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
              Track water alerts. Pin leaks. Report fast.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Live distribution alerts, geo-tagged community reports, and restoration timelines for your local zone.
            </p>

            {error && (
              <p className="text-xs font-medium text-red-600">{error}</p>
            )}

            <div className="pt-1 flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={loading}
                onClick={handleGuest}
                className="inline-flex items-center gap-2.5 rounded-xl px-6 py-3.5 text-sm font-semibold text-white transition shadow-sm disabled:opacity-50"
                style={{ backgroundColor: 'var(--aqua-primary)' }}
              >
                <span>{loading ? 'Entering Portal...' : 'Continue as Guest'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5" style={{ color: 'var(--aqua-primary)' }} />
                R2 Photo Evidence
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" style={{ color: 'var(--aqua-primary)' }} />
                Exact Coordinates
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5" style={{ color: 'var(--aqua-primary)' }} />
                Live Zone Feed
              </span>
            </div>
          </div>

          {/* Right Column: Frameless Hairline-Separated Telemetry Index */}
          <div className="lg:col-span-5 lg:pt-6">
            <div className="divide-y border-t border-b" style={{ borderColor: 'var(--aqua-rule)' }}>
              {TELEMETRY_ROWS.map((row) => (
                <div key={row.label} className="py-4 flex items-baseline justify-between gap-4" style={{ borderColor: 'var(--aqua-rule)' }}>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 shrink-0 w-20">
                    {row.label}
                  </span>
                  <div className="flex-1 text-right sm:text-left">
                    <p className="text-sm font-semibold text-slate-900">{row.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{row.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <div className="relative z-10 h-6" />
    </div>
  );
}
