import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Droplets,
  HandHeart,
  MapPin,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { loginAsGuest, UserSession } from '../lib/userSession';

interface LoginGateProps {
  onAuthenticated: (session: UserSession) => void;
}

const SLIDES = [
  {
    title: 'Report Water & Sewerage Issues',
    description: 'Snap R2 photo evidence, pin exact coordinates, and log leaks or blockages.',
    icon: Camera,
    badge: 'Citizen Reporting',
  },
  {
    title: 'Claim Any Issue to Solve',
    description: 'Volunteers claim open complaints in Turso with owner release protection.',
    icon: HandHeart,
    badge: 'Volunteer Action',
  },
  {
    title: 'Select Location for Local Data',
    description: 'Pick your zone on first login to filter alerts, map focus, and complaints.',
    icon: MapPin,
    badge: 'Zone Filtering',
  },
];

export default function LoginGate({ onAuthenticated }: LoginGateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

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

  const activeSlide = SLIDES[slideIndex];
  const SlideIcon = activeSlide.icon;

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left/Hero Slideshow Panel */}
        <section
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-600 to-sky-800 p-8 text-white flex flex-col justify-between shadow-sm min-h-[320px]"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 border border-white/25">
                <Droplets className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">Aqua Alert</h1>
                <p className="text-xs text-sky-100">Municipal Water &amp; Flood Portal</p>
              </div>
            </div>
            <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium text-sky-50">
              {activeSlide.badge}
            </span>
          </div>

          <div className="my-8 space-y-4">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 border border-white/20">
              <SlideIcon className="h-6 w-6 text-white" />
            </div>
            <h2 className="text-2xl font-bold leading-snug">{activeSlide.title}</h2>
            <p className="text-sm text-sky-100 leading-relaxed max-w-md">{activeSlide.description}</p>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-white/15">
            <div className="flex items-center gap-2">
              {SLIDES.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setSlideIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === slideIndex ? 'w-6 bg-white' : 'w-2 bg-white/40 hover:bg-white/60'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() => setSlideIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
                className="rounded-lg border border-white/20 bg-white/10 p-1.5 hover:bg-white/20 transition"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => setSlideIndex((prev) => (prev + 1) % SLIDES.length)}
                className="rounded-lg border border-white/20 bg-white/10 p-1.5 hover:bg-white/20 transition"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Right Official Sign-In Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm flex flex-col justify-between space-y-6">
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-900">Sign in to Aqua Alert</h2>
            <p className="text-sm text-slate-600">
              Access live water alerts, interactive incident maps, and community reporting.
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={loading}
              onClick={handleGuest}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition"
            >
              <UserCheck className="h-4 w-4" />
              Continue as Guest
            </button>
          </div>

          {/* Permission Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Access Summary</p>
            <p>
              <strong className="text-slate-800">Guest:</strong> View live alerts, interactive map, and complaints, submit reports with R2 photos, claim complaints, and track your submissions.
            </p>
            <p>
              <strong className="text-slate-800">Admin:</strong> Manage official alerts and dispatch operations.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Official Civic Water Portal</span>
            <Link to="/login" className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-700 font-medium">
              <ShieldCheck className="h-3.5 w-3.5" /> Admin Login
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
