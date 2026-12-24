import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, ShieldCheck, UserCheck } from 'lucide-react';
import { loginAsGuest, loginWithGoogleCredential, UserSession } from '../lib/userSession';

interface LoginGateProps {
  onAuthenticated: (session: UserSession) => void;
}

export default function LoginGate({ onAuthenticated }: LoginGateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const googleClientId = (import.meta as any)?.env?.VITE_GOOGLE_CLIENT_ID || '';

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;
    const scriptId = 'google-gsi-client';
    const initGsi = () => {
      const g = (window as any).google;
      if (!g?.accounts?.id || !googleBtnRef.current) return;
      g.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: any) => {
          if (!response?.credential) return;
          setLoading(true);
          setError('');
          try {
            const session = await loginWithGoogleCredential(response.credential);
            onAuthenticated(session);
          } catch (err: any) {
            setError(err?.message || 'Google sign-in failed');
          } finally {
            setLoading(false);
          }
        },
      });
      g.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
      });
    };

    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGsi;
      document.body.appendChild(script);
    } else {
      initGsi();
    }
  }, [googleClientId, onAuthenticated]);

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
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-600 text-white">
            <Droplets className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Aqua Alert</h1>
            <p className="text-xs text-slate-500">Municipal Water, Flood &amp; Supply Status</p>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Sign in to view live water &amp; flood alerts, filter by your neighborhood, and report or claim community issues.
        </p>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {googleClientId ? (
            <div className="flex justify-center">
              <div ref={googleBtnRef} />
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500 text-center">
              Google Sign-In is available when <code className="text-slate-700">VITE_GOOGLE_CLIENT_ID</code> is configured.
            </div>
          )}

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

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Guests can view &amp; report locally</span>
          <Link to="/login" className="inline-flex items-center gap-1 text-sky-600 hover:text-sky-700 font-medium">
            <ShieldCheck className="h-3.5 w-3.5" /> Admin Login
          </Link>
        </div>
      </div>
    </div>
  );
}
