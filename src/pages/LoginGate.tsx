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
        @keyframes aquaOrbFloatA {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(60px, -40px, 0) scale(1.06); }
        }
        @keyframes aquaOrbFloatB {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(-70px, 45px, 0) scale(1.08); }
        }
        @keyframes aquaShimmerSweep {
          0% { background-position: 0% 50%; }
          100% { background-position: 220% 50%; }
        }
        @keyframes aquaHeartbeat {
          0%, 100% { transform: scale(1); }
          12% { transform: scale(1.045); }
          22% { transform: scale(1); }
          32% { transform: scale(1.03); }
          44% { transform: scale(1); }
        }
        @keyframes aquaCtaHalo {
          0% { transform: scale(1); opacity: 0.55; }
          45%, 100% { transform: scale(1.16, 1.38); opacity: 0; }
        }
        .aqua-cta-primary {
          position: relative;
          background: linear-gradient(135deg, #0284c7 0%, #0ea5e9 55%, #0369a1 100%);
          box-shadow: 0 10px 26px -6px rgba(2, 132, 199, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.25) inset;
        }
        .aqua-cta-primary::after {
          content: '';
          position: absolute;
          inset: -2px;
          border-radius: 0.85rem;
          border: 2px solid rgba(14, 165, 233, 0.5);
          pointer-events: none;
          opacity: 0;
        }
        .aqua-hero-shimmer {
          color: var(--aqua-ink);
        }
        @supports (-webkit-background-clip: text) or (background-clip: text) {
          .aqua-hero-shimmer {
            background-image: linear-gradient(110deg, #0f172a 0%, #0284c7 28%, #22d3ee 50%, #0369a1 72%, #0f172a 100%);
            background-size: 220% auto;
            -webkit-background-clip: text;
            background-clip: text;
            -webkit-text-fill-color: transparent;
          }
        }
        @media (prefers-reduced-motion: no-preference) {
          .aqua-contour-layer {
            animation: aquaContourDrift 26s linear infinite;
          }
          .aqua-orb-a {
            animation: aquaOrbFloatA 20s ease-in-out infinite;
          }
          .aqua-orb-b {
            animation: aquaOrbFloatB 24s ease-in-out infinite;
          }
          .aqua-hero-shimmer {
            animation: aquaShimmerSweep 8s linear infinite;
          }
          .aqua-cta-primary {
            animation: aquaHeartbeat 2.6s ease-in-out infinite;
          }
          .aqua-cta-primary::after {
            animation: aquaCtaHalo 2.6s ease-out infinite;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .aqua-hero-shimmer {
            background: none;
            background-clip: border-box;
            -webkit-background-clip: border-box;
            -webkit-text-fill-color: currentColor;
            color: var(--aqua-ink);
          }
          .aqua-cta-primary {
            animation: none;
            transform: scale(1);
          }
          .aqua-cta-primary::after {
            animation: none;
            opacity: 0;
          }
        }
      `}</style>

      {/* Giant Drifting Radial Caustic/Orb Washes */}
      <div
        aria-hidden="true"
        className="aqua-orb-a pointer-events-none absolute -top-48 -left-40 z-0 h-[900px] w-[900px] rounded-full opacity-50 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(14,165,233,0.22) 0%, rgba(34,211,238,0.10) 45%, transparent 72%)' }}
      />
      <div
        aria-hidden="true"
        className="aqua-orb-b pointer-events-none absolute -bottom-56 -right-40 z-0 h-[820px] w-[820px] rounded-full opacity-45 blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(2,132,199,0.20) 0%, rgba(15,23,42,0.08) 50%, transparent 75%)' }}
      />

      {/* Full-Bleed Oversized Bathymetric Contour Ribbons */}
      <div
        aria-hidden="true"
        className="aqua-contour-layer pointer-events-none absolute inset-x-0 bottom-0 z-0 h-72 w-[280%]"
      >
        <svg
          viewBox="0 0 2880 260"
          preserveAspectRatio="none"
          className="h-full w-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0,120 C240,55 480,185 720,120 C960,55 1200,185 1440,120 C1680,55 1920,185 2160,120 C2400,55 2640,185 2880,120"
            fill="none"
            stroke="rgba(2, 132, 199, 0.22)"
            strokeWidth="3"
          />
          <path
            d="M0,165 C240,105 480,220 720,165 C960,105 1200,220 1440,165 C1680,105 1920,220 2160,165 C2400,105 2640,220 2880,165"
            fill="none"
            stroke="rgba(15, 23, 42, 0.10)"
            strokeWidth="2.5"
          />
          <path
            d="M0,205 C240,165 480,240 720,205 C960,165 1200,240 1440,205 C1680,165 1920,240 2160,205 C2400,165 2640,240 2880,205 L2880,260 L0,260 Z"
            fill="rgba(2, 132, 199, 0.08)"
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

            <h1 className="aqua-hero-shimmer text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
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
                className="aqua-cta-primary inline-flex items-center gap-2.5 rounded-xl px-6 py-3.5 text-sm font-semibold text-white transition disabled:opacity-50"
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
