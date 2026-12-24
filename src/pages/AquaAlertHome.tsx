import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Droplets,
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  MapPin,
  RefreshCw,
  PlusCircle,
  CheckCircle2,
  PhoneCall,
  Map as MapIcon,
  LogOut,
  X,
} from 'lucide-react';
import AquaMap, { MapPin as AquaMapPin } from '../components/AquaMap';
import { getGuestReportIds, UserSession } from '../lib/userSession';
import { ALL_AREAS_FLAT, resolveLocationCoords } from '../config/locations';

interface AlertItem {
  id: number;
  title: string;
  zone: string;
  category: string;
  severity: string;
  status: string;
  description: string;
  outage_start?: string | null;
  estimated_restoration?: string | null;
  restoration_progress?: number;
  lat?: number | null;
  lng?: number | null;
  created_at?: string;
}

interface CommunityReport {
  id: number;
  title: string;
  zone: string;
  category: string;
  severity: string;
  description: string;
  reporter_name?: string | null;
  photo_url?: string | null;
  lat?: number | null;
  lng?: number | null;
  status: string;
  claimed_by?: string | null;
  claimed_contact?: string | null;
  claimed_at?: string | null;
  created_at: string;
}

const ZONES = ['All', ...ALL_AREAS_FLAT];
const SEVERITIES = [
  { value: 'all', label: 'All Severities' },
  { value: 'critical', label: 'Critical' },
  { value: 'warning', label: 'Warning' },
  { value: 'resolved', label: 'Resolved' },
];

function formatTime(iso?: string | null) {
  if (!iso) return 'TBD';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function severityBadge(severity: string) {
  switch (severity) {
    case 'critical':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'warning':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'resolved':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    default:
      return 'bg-sky-50 text-sky-700 border-sky-200';
  }
}

function statusBadge(status: string) {
  switch (status) {
    case 'active':
      return 'bg-red-100 text-red-800';
    case 'restoring':
      return 'bg-sky-100 text-sky-800';
    case 'investigating':
      return 'bg-amber-100 text-amber-800';
    case 'resolved':
      return 'bg-emerald-100 text-emerald-800';
    default:
      return 'bg-slate-100 text-slate-700';
  }
}

interface AquaAlertHomeProps {
  session: UserSession;
  onOpenAreaSelector: () => void;
  onSignOut: () => void;
}

export default function AquaAlertHome({ session, onOpenAreaSelector, onSignOut }: AquaAlertHomeProps) {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [myReports, setMyReports] = useState<CommunityReport[]>([]);
  const [selectedZone, setSelectedZone] = useState(session.preferred_zone || 'All');
  const [selectedSeverity, setSelectedSeverity] = useState('all');
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [activeView, setActiveView] = useState<'feed' | 'complaints' | 'my-reports'>('feed');
  const [showComplaintPins, setShowComplaintPins] = useState(false);
  const [showUnmapped, setShowUnmapped] = useState(false);
  const [focusedAlertId, setFocusedAlertId] = useState<number | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const [markedCoords, setMarkedCoords] = useState<[number, number] | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [selectedReport, setSelectedReport] = useState<CommunityReport | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedReport) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedReport(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedReport]);

  function scrollRail(dir: 'prev' | 'next') {
    if (!railRef.current) return;
    const offset = dir === 'next' ? 340 : -340;
    railRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  }
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [volunteerName, setVolunteerName] = useState('');
  const [volunteerContact, setVolunteerContact] = useState('');
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimError, setClaimError] = useState('');

  useEffect(() => {
    if (session.preferred_zone) {
      setSelectedZone(session.preferred_zone);
    }
  }, [session.preferred_zone]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedZone !== 'All') params.set('zone', selectedZone);
      if (selectedSeverity !== 'all') params.set('severity', selectedSeverity);

      const myParams = new URLSearchParams({ mine: '1' });
      if (session.email) {
        myParams.set('email', session.email);
      } else {
        const ids = getGuestReportIds();
        if (ids.length > 0) myParams.set('ids', ids.join(','));
      }

      const [alertsRes, reportsRes, myRes] = await Promise.all([
        fetch(`/api/alerts?${params.toString()}`),
        fetch(`/api/reports${selectedZone !== 'All' ? `?zone=${encodeURIComponent(selectedZone)}` : ''}`),
        fetch(`/api/reports?${myParams.toString()}`),
      ]);

      if (alertsRes.ok) {
        const data = await alertsRes.json();
        setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
      }
      if (reportsRes.ok) {
        const rData = await reportsRes.json();
        setReports(Array.isArray(rData.reports) ? rData.reports : []);
      }
      if (myRes.ok) {
        const mData = await myRes.json();
        setMyReports(Array.isArray(mData.reports) ? mData.reports : []);
      }
      setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch {
      // keep existing state on transient network error
    } finally {
      setLoading(false);
    }
  }, [selectedZone, selectedSeverity, session.email]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 45000);
    return () => clearInterval(timer);
  }, [loadData]);

  const activeCount = alerts.filter((a) => a.status !== 'resolved').length;
  const criticalCount = alerts.filter((a) => a.severity === 'critical' && a.status !== 'resolved').length;
  const warningCount = alerts.filter((a) => a.severity === 'warning' && a.status !== 'resolved').length;
  const resolvedCount = alerts.filter((a) => a.severity === 'resolved' || a.status === 'resolved').length;

  const focusedAlert = alerts.find((a) => a.id === focusedAlertId) || null;
  const focusedPin =
    focusedAlert && typeof focusedAlert.lat === 'number' && typeof focusedAlert.lng === 'number'
      ? { lat: focusedAlert.lat, lng: focusedAlert.lng }
      : null;

  const selectedAreaCoords =
    selectedZone && selectedZone !== 'All'
      ? resolveLocationCoords({ area: selectedZone })
      : null;

  const hasValidCoords = (lat?: number | null, lng?: number | null) =>
    typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);

  const mappedPins: AquaMapPin[] = [
    ...alerts
      .filter((a) => hasValidCoords(a.lat, a.lng))
      .map((a) => ({
        id: `alert-${a.id}`,
        kind: 'alert' as const,
        title: a.title,
        zone: a.zone,
        severity: a.severity,
        status: a.status,
        description: a.description,
        lat: a.lat as number,
        lng: a.lng as number,
      })),
    ...(showComplaintPins
      ? reports
          .filter((r) => hasValidCoords(r.lat, r.lng))
          .map((r) => ({
            id: `report-${r.id}`,
            kind: 'report' as const,
            title: r.title,
            zone: r.zone,
            severity: r.severity,
            status: r.status,
            description: r.description,
            lat: r.lat as number,
            lng: r.lng as number,
          }))
      : []),
  ];

  const unmappedItems = [
    ...alerts.filter((a) => !hasValidCoords(a.lat, a.lng)).map((a) => ({ ...a, kind: 'Alert' })),
    ...(showComplaintPins
      ? reports.filter((r) => !hasValidCoords(r.lat, r.lng)).map((r) => ({ ...r, kind: 'Report' }))
      : []),
  ];

  async function handleClaimSubmit(e: React.FormEvent, reportId: number) {
    e.preventDefault();
    if (!volunteerName.trim()) return;
    setClaimBusy(true);
    setClaimError('');
    try {
      const res = await fetch('/api/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: reportId,
          action: 'claim',
          claimed_by: volunteerName.trim(),
          claimed_contact: volunteerContact.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to claim complaint');
      }
      setClaimingId(null);
      setVolunteerName('');
      setVolunteerContact('');
      setSelectedReport((prev) =>
        prev && prev.id === reportId
          ? { ...prev, status: 'claimed', claimed_by: data.claimed_by, claimed_contact: data.claimed_contact, claimed_at: data.claimed_at }
          : prev
      );
      await loadData();
    } catch (err: any) {
      setClaimError(err?.message || 'Failed to claim complaint');
    } finally {
      setClaimBusy(false);
    }
  }

  async function handleReleaseClaim(reportId: number) {
    setClaimBusy(true);
    setClaimError('');
    try {
      const res = await fetch('/api/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: reportId, action: 'release' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to release claim');
      }
      setSelectedReport((prev) =>
        prev && prev.id === reportId
          ? { ...prev, status: 'open', claimed_by: null, claimed_contact: null, claimed_at: null }
          : prev
      );
      await loadData();
    } catch (err: any) {
      setClaimError(err?.message || 'Failed to release claim');
    } finally {
      setClaimBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Civic Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white">
              <Droplets className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-bold tracking-tight text-slate-900">Aqua Alert</h1>
                <button
                  type="button"
                  onClick={onOpenAreaSelector}
                  className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 hover:bg-sky-100 transition"
                >
                  <MapPin className="h-3 w-3" />
                  {selectedZone === 'All' ? 'All Areas' : selectedZone}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                Municipal Water &amp; Flood Status {lastUpdated ? `· Synced ${lastUpdated}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setActiveView('feed')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  activeView === 'feed' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Live Feed
              </button>
              <button
                type="button"
                onClick={() => setActiveView('complaints')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  activeView === 'complaints' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Complaints ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveView('my-reports')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  activeView === 'my-reports' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                My Reports ({myReports.length})
              </button>
            </div>

            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 transition"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Report Issue
            </Link>
            <button
              onClick={loadData}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 transition"
              title="Refresh live feed"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onSignOut}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 transition"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 space-y-5">
        {/* 3-Tile KPI Strip */}
        <section className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
            <p className="text-[11px] font-medium text-slate-500">Active Alerts</p>
            <p className="mt-0.5 text-xl font-bold text-sky-700">{activeCount}</p>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-3">
            <p className="text-[11px] font-medium text-red-700">Critical Incidents</p>
            <p className="mt-0.5 text-xl font-bold text-red-800">{criticalCount}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3">
            <p className="text-[11px] font-medium text-amber-800">Open Complaints</p>
            <p className="mt-0.5 text-xl font-bold text-amber-900">
              {reports.filter((r) => r.status !== 'resolved').length}
            </p>
          </div>
        </section>

        {/* Zone & Severity Filters */}
        <section className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {ZONES.map((zone) => (
              <button
                key={zone}
                onClick={() => setSelectedZone(zone)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedZone === zone
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {zone === 'All' ? 'All Areas' : zone}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeView === 'feed' && (
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showComplaintPins}
                  onChange={(e) => setShowComplaintPins(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                Complaint pins
              </label>
            )}
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-sky-500 focus:outline-none"
            >
              {SEVERITIES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {activeView === 'feed' ? (
          <div className="space-y-3">
            {/* Slim Telemetry Sub-Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-slate-700">Telemetry</span>
                <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                  <span className="h-2 w-2 rounded-full bg-red-500" /> {criticalCount} critical
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                  <span className="h-2 w-2 rounded-full bg-amber-500" /> {warningCount} warning
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> {resolvedCount} resolved
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-500">
                <span>Last sync: {lastUpdated || 'just now'}</span>
                <button
                  type="button"
                  onClick={loadData}
                  className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-800"
                >
                  <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

          {/* Split Desktop Workspace: Sticky Map (7 cols) + Alert Feed (5 cols) */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 lg:sticky lg:top-20 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                  <MapIcon className="h-4 w-4 text-sky-600" /> Live Incident Map
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <button
                    type="button"
                    onClick={() => setPinMode((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      pinMode
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <MapPin className="h-3 w-3" />
                    {pinMode ? 'Done Marking' : 'Mark Spot'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGpsError('');
                      if (!navigator.geolocation) {
                        setGpsError('Geolocation is not supported by your browser.');
                        return;
                      }
                      navigator.geolocation.getCurrentPosition(
                        (pos) => {
                          setMarkedCoords([
                            Number(pos.coords.latitude.toFixed(6)),
                            Number(pos.coords.longitude.toFixed(6)),
                          ]);
                          setPinMode(true);
                        },
                        () => setGpsError('Unable to retrieve GPS location.')
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Crosshair className="h-3 w-3 text-sky-600" /> Use GPS
                  </button>
                  {focusedAlertId !== null && (
                    <button
                      type="button"
                      onClick={() => setFocusedAlertId(null)}
                      className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 hover:bg-sky-100"
                    >
                      Clear focus
                    </button>
                  )}
                  <span>{mappedPins.length} mapped</span>
                  {unmappedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowUnmapped((v) => !v)}
                      className="font-medium text-sky-700 hover:text-sky-800 underline"
                    >
                      {showUnmapped ? 'Hide' : 'Show'} unmapped ({unmappedItems.length})
                    </button>
                  )}
                </div>
              </div>

              {gpsError && (
                <p className="text-[11px] text-red-600">{gpsError}</p>
              )}

              {markedCoords && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs">
                  <span className="font-mono text-[11px] text-sky-900">
                    Spot: {markedCoords[0]}, {markedCoords[1]}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMarkedCoords(null)}
                      className="text-[11px] text-slate-600 hover:text-slate-900 underline"
                    >
                      Clear Pin
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const q = new URLSearchParams({
                          lat: String(markedCoords[0]),
                          lng: String(markedCoords[1]),
                        });
                        if (selectedZone && selectedZone !== 'All') q.set('zone', selectedZone);
                        navigate(`/report?${q.toString()}`);
                      }}
                      className="rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-700 transition"
                    >
                      Report This Spot
                    </button>
                  </div>
                </div>
              )}

              <AquaMap
                pins={mappedPins}
                focusedPin={focusedPin}
                centerCoords={markedCoords ?? selectedAreaCoords}
                pinMode={pinMode}
                markedCoords={markedCoords}
                onMarkCoords={(coords) => setMarkedCoords(coords)}
                heightClass="h-[420px]"
              />

              {showUnmapped && unmappedItems.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Unmapped Records ({unmappedItems.length})
                  </h3>
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {unmappedItems.map((item) => (
                      <li key={`${item.kind}-${item.id}`} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
                        <span className="font-medium text-slate-800 truncate">{item.title}</span>
                        <span className="shrink-0 ml-2 text-[10px] text-slate-500 uppercase">{item.zone} · {item.severity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Alert &amp; Restoration Feed</h2>
                <span className="text-xs text-slate-500">{alerts.length} shown</span>
              </div>

              {alerts.length === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-6 text-center space-y-1.5">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600" />
                  <p className="text-sm font-semibold text-emerald-900">All Zones Nominal</p>
                  <p className="text-xs text-emerald-700">
                    No active water or flood alerts. Last checked: {lastUpdated || 'just now'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {alerts.map((alert) => {
                    const progress = Math.min(100, Math.max(0, Number(alert.restoration_progress ?? 0)));
                    const isFocused = focusedAlertId === alert.id;
                    return (
                      <article
                        key={alert.id}
                        onClick={() => setFocusedAlertId(isFocused ? null : alert.id)}
                        className={`cursor-pointer rounded-xl border p-4 shadow-xs space-y-2.5 transition ${
                          isFocused
                            ? 'border-sky-500 bg-sky-50/40 ring-1 ring-sky-500/30'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold uppercase ${severityBadge(alert.severity)}`}>
                              {alert.severity === 'resolved' ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                              {alert.severity}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 font-medium capitalize ${statusBadge(alert.status)}`}>
                              {alert.status}
                            </span>
                          </div>
                          <span className="text-slate-500 font-medium truncate">{alert.zone}</span>
                        </div>

                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">{alert.title}</h3>
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{alert.description}</p>
                        </div>

                        <div className="space-y-1 pt-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-sky-600" />
                              {formatTime(alert.outage_start)}
                            </span>
                            <span>Est: {formatTime(alert.estimated_restoration)} ({progress}%)</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full transition-all ${
                                alert.status === 'resolved' ? 'bg-emerald-500' : 'bg-sky-600'
                              }`}
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
          </div>
        ) : activeView === 'my-reports' ? (
          /* My Reports Slide Rail */
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('feed')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <h2 className="text-base font-semibold text-slate-900">
                  My Reports ({myReports.length})
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    {session.role === 'guest' ? '(Session-local guest submissions)' : `(${session.email})`}
                  </span>
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {myReports.length > 0 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous report"
                      onClick={() => scrollRail('prev')}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next report"
                      onClick={() => scrollRail('next')}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
                <Link to="/report" className="text-xs font-medium text-sky-600 hover:text-sky-700 ml-1">
                  + Submit Report
                </Link>
              </div>
            </div>

            {myReports.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                You have not submitted any reports yet.
              </div>
            ) : (
              <div
                ref={railRef}
                className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
              >
                {myReports.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    aria-expanded={selectedReport?.id === rep.id}
                    onClick={() => setSelectedReport(rep)}
                    className="snap-start shrink-0 w-[300px] sm:w-[340px] text-left rounded-2xl border border-slate-200 bg-white shadow-xs hover:border-sky-400 transition overflow-hidden flex flex-col"
                  >
                    {rep.photo_url && (
                      <img src={rep.photo_url} alt={rep.title} className="h-36 w-full object-cover border-b border-slate-200" loading="lazy" />
                    )}
                    <div className="p-4 space-y-2 flex-1 flex flex-col justify-between w-full">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-700">{rep.zone || 'Unspecified'}</span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${severityBadge(rep.severity)}`}>
                            {rep.severity}
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 line-clamp-1">{rep.title}</h3>
                        <p className="text-xs text-slate-600 line-clamp-2">{rep.description}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                        <span className="text-slate-400">#{rep.id} · {rep.status}</span>
                        <span className="font-semibold text-sky-700">Open details →</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          /* Community Complaints Slide Rail & Volunteer Claim View */
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('feed')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <h2 className="text-base font-semibold text-slate-900">Community Complaints ({reports.length})</h2>
              </div>
              <div className="flex items-center gap-2">
                {reports.length > 0 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous complaint"
                      onClick={() => scrollRail('prev')}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next complaint"
                      onClick={() => scrollRail('next')}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
                <Link to="/report" className="text-xs font-medium text-sky-600 hover:text-sky-700 ml-1">
                  + Submit Report
                </Link>
              </div>
            </div>

            {claimError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {claimError}
              </div>
            )}

            {reports.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No community complaints yet for this zone.
              </div>
            ) : (
              <div
                ref={railRef}
                className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
              >
                {reports.map((rep) => {
                  const isClaimed = rep.status === 'claimed' && Boolean(rep.claimed_by);
                  return (
                    <div
                      key={rep.id}
                      className="snap-start shrink-0 w-[300px] sm:w-[340px] rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden flex flex-col"
                    >
                      {rep.photo_url && (
                        <img
                          src={rep.photo_url}
                          alt={rep.title}
                          className="h-36 w-full object-cover border-b border-slate-200"
                          loading="lazy"
                        />
                      )}
                      <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                        <button
                          type="button"
                          aria-expanded={selectedReport?.id === rep.id}
                          onClick={() => setSelectedReport(rep)}
                          className="text-left space-y-1.5 w-full group"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-700">{rep.zone || 'Unspecified'}</span>
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${severityBadge(rep.severity)}`}>
                              {rep.severity}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900 group-hover:text-sky-700 line-clamp-1">{rep.title}</h3>
                          <p className="text-xs text-slate-600 line-clamp-2">{rep.description}</p>
                          <div className="flex items-center justify-between text-[11px] pt-1">
                            <span className="text-slate-400">#{rep.id} · {formatTime(rep.created_at)}</span>
                            <span className="font-semibold text-sky-700">Open details →</span>
                          </div>
                        </button>

                        <div className="pt-2 border-t border-slate-100">
                          {isClaimed ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Claimed by {rep.claimed_by}
                              </span>
                              <button
                                type="button"
                                disabled={claimBusy}
                                onClick={() => handleReleaseClaim(rep.id)}
                                className="text-[11px] text-slate-500 hover:text-slate-800 underline"
                              >
                                Release
                              </button>
                            </div>
                          ) : claimingId === rep.id ? (
                            <form onSubmit={(e) => handleClaimSubmit(e, rep.id)} className="space-y-2">
                              <input
                                type="text"
                                required
                                value={volunteerName}
                                onChange={(e) => setVolunteerName(e.target.value)}
                                placeholder="Your name *"
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                              />
                              <input
                                type="text"
                                value={volunteerContact}
                                onChange={(e) => setVolunteerContact(e.target.value)}
                                placeholder="Contact (optional)"
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="submit"
                                  disabled={claimBusy}
                                  className="flex-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                                >
                                  {claimBusy ? 'Saving...' : 'Confirm Claim'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setClaimingId(null)}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setClaimingId(rep.id);
                                setVolunteerName('');
                                setVolunteerContact('');
                              }}
                              className="w-full rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition"
                            >
                              Claim to Solve
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Slide-Over Complaint Inspector Drawer */}
        {selectedReport && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setSelectedReport(null)}
          >
            <aside
              className="relative w-full max-w-md bg-white h-full overflow-y-auto p-6 shadow-xl border-l border-slate-200 flex flex-col justify-between gap-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400">#{selectedReport.id}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${severityBadge(selectedReport.severity)}`}>
                      {selectedReport.severity}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium capitalize text-slate-700">
                      {selectedReport.status}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Close details"
                    onClick={() => setSelectedReport(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {selectedReport.photo_url && (
                  <img
                    src={selectedReport.photo_url}
                    alt={selectedReport.title}
                    className="w-full max-h-60 object-cover rounded-xl border border-slate-200"
                  />
                )}

                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-slate-900">{selectedReport.title}</h3>
                  <p className="text-xs text-slate-500">
                    Zone: <strong className="text-slate-700">{selectedReport.zone || 'Unspecified'}</strong> · Category: <strong className="text-slate-700 capitalize">{selectedReport.category}</strong>
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap pt-1">
                    {selectedReport.description}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Submitted</span>
                    <span className="font-medium text-slate-800">{formatTime(selectedReport.created_at)}</span>
                  </div>
                  {selectedReport.reporter_name && (
                    <div className="flex items-center justify-between">
                      <span>Reporter</span>
                      <span className="font-medium text-slate-800">{selectedReport.reporter_name}</span>
                    </div>
                  )}
                  {selectedReport.claimed_by && (
                    <div className="flex items-center justify-between">
                      <span>Claimed By</span>
                      <span className="font-medium text-emerald-700">{selectedReport.claimed_by}</span>
                    </div>
                  )}
                  {hasValidCoords(selectedReport.lat, selectedReport.lng) && (
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                      <span className="font-mono text-[11px]">{selectedReport.lat}, {selectedReport.lng}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowComplaintPins(true);
                          setMarkedCoords([selectedReport.lat as number, selectedReport.lng as number]);
                          setActiveView('feed');
                          setSelectedReport(null);
                        }}
                        className="font-semibold text-sky-700 hover:text-sky-800 underline"
                      >
                        View on Map
                      </button>
                    </div>
                  )}
                </div>

                {/* Volunteer Claim / Release inside Inspector Drawer */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                  {claimError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {claimError}
                    </div>
                  )}
                  {selectedReport.status === 'claimed' && selectedReport.claimed_by ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Claimed by {selectedReport.claimed_by}
                      </span>
                      <button
                        type="button"
                        disabled={claimBusy}
                        onClick={() => handleReleaseClaim(selectedReport.id)}
                        className="text-xs text-slate-500 hover:text-slate-800 underline"
                      >
                        Release
                      </button>
                    </div>
                  ) : claimingId === selectedReport.id ? (
                    <form onSubmit={(e) => handleClaimSubmit(e, selectedReport.id)} className="space-y-2">
                      <input
                        type="text"
                        required
                        value={volunteerName}
                        onChange={(e) => setVolunteerName(e.target.value)}
                        placeholder="Your name *"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={volunteerContact}
                        onChange={(e) => setVolunteerContact(e.target.value)}
                        placeholder="Contact (optional)"
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={claimBusy}
                          className="flex-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                        >
                          {claimBusy ? 'Saving...' : 'Confirm Claim'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setClaimingId(null)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setClaimingId(selectedReport.id);
                        setVolunteerName('');
                        setVolunteerContact('');
                      }}
                      className="w-full rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition"
                    >
                      Claim to Solve
                    </button>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close Inspector
              </button>
            </aside>
          </div>
        )}

        {/* Compact Dispatch Footer */}
        <footer className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
            <PhoneCall className="h-3.5 w-3.5 text-sky-600" />
            Municipal Water &amp; Sewer Operations
          </span>
          <span className="text-slate-500">Report active leaks or pressure drops using the issue form above.</span>
        </footer>
      </main>
    </div>
  );
}
