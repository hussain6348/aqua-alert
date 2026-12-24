import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Camera, CheckCircle2, Crosshair, Droplets, Loader2, MapPin, UploadCloud } from 'lucide-react';
import AquaMap from '../components/AquaMap';
import { saveGuestReportId, UserSession } from '../lib/userSession';
import { LOCATION_HIERARCHY, PROVINCES, resolveLocationCoords } from '../config/locations';

const CATEGORIES = [
  { value: 'leak', label: 'Pipe Leak / Main Break' },
  { value: 'flood', label: 'Street Flooding / Drainage' },
  { value: 'outage', label: 'No Water / Low Pressure' },
  { value: 'quality', label: 'Discolored / Odor Water' },
];

function findLocationPath(targetArea: string | null): { province: string; city: string; area: string; custom: string } {
  if (!targetArea || targetArea === 'All') return { province: '', city: '', area: '', custom: '' };
  for (const [prov, cities] of Object.entries(LOCATION_HIERARCHY)) {
    for (const [cty, areas] of Object.entries(cities)) {
      if (areas.includes(targetArea)) {
        return { province: prov, city: cty, area: targetArea, custom: '' };
      }
    }
  }
  return { province: '', city: '', area: '__custom__', custom: targetArea };
}

interface ReportIssueProps {
  session: UserSession;
}

export default function ReportIssue({ session }: ReportIssueProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paramZone = searchParams.get('zone');
  const paramLat = Number(searchParams.get('lat'));
  const paramLng = Number(searchParams.get('lng'));
  const initialCoords =
    searchParams.get('lat') && searchParams.get('lng') && Number.isFinite(paramLat) && Number.isFinite(paramLng)
      ? { lat: paramLat, lng: paramLng }
      : null;

  const initialZoneName =
    paramZone && paramZone !== 'All'
      ? paramZone
      : session.preferred_zone && session.preferred_zone !== 'All'
      ? session.preferred_zone
      : '';
  const initialPath = findLocationPath(initialZoneName);
  const [title, setTitle] = useState('');
  const [province, setProvince] = useState(initialPath.province);
  const [city, setCity] = useState(initialPath.city);
  const [area, setArea] = useState(initialPath.area);
  const [customArea, setCustomArea] = useState(initialPath.custom);

  const cities = province ? Object.keys(LOCATION_HIERARCHY[province] || {}) : [];
  const areas = province && city ? LOCATION_HIERARCHY[province]?.[city] || [] : [];
  const effectiveZone = area === '__custom__' ? customArea.trim() : area;
  const areaCoords = resolveLocationCoords({ province, city, area: effectiveZone });
  const areaZoom = effectiveZone ? 14 : city ? 12 : 9;
  const [category, setCategory] = useState('leak');
  const [severity, setSeverity] = useState('warning');
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState(session.role !== 'guest' ? session.name : '');
  const [reporterContact, setReporterContact] = useState(session.role !== 'guest' && session.email ? session.email : '');
  const [photoUrl, setPhotoUrl] = useState('');
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(initialCoords);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/report-upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Photo upload failed');
      }
      setPhotoUrl(data.url);
    } catch (err: any) {
      setError(err?.message || 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveZone) {
      setError('Please select a Province, City, and Area.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          zone: effectiveZone,
          category,
          severity,
          description,
          reporter_name: reporterName,
          reporter_contact: reporterContact,
          reporter_email: session.email || null,
          photo_url: photoUrl || null,
          lat: pickedCoords?.lat ?? null,
          lng: pickedCoords?.lng ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit report');
      }
      if (data.id) {
        saveGuestReportId(Number(data.id));
      }
      setSubmitted(true);
      setTimeout(() => navigate('/'), 1500);
    } catch (err: any) {
      setError(err?.message || 'Failed to submit report');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" />
            Back to Live Feed
          </Link>
          <div className="flex items-center gap-2 text-sky-600 font-semibold text-sm">
            <Droplets className="h-4 w-4" />
            Aqua Alert
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Report a Water Leak, Flood, or Outage</h1>
          <p className="mt-1 text-sm text-slate-500">
            Reports appear on the community feed and help dispatch crews prioritize repairs.
          </p>

          {submitted ? (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-2">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="text-base font-semibold text-emerald-800">Report Submitted</p>
              <p className="text-xs text-emerald-700">Redirecting to the live alert feed...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Issue Title *</label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Burst water main near 5th & Pine"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Province *</label>
                      <select
                        value={province}
                        onChange={(e) => {
                          setProvince(e.target.value);
                          setCity('');
                          setArea('');
                          setCustomArea('');
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="">Select Province...</option>
                        {PROVINCES.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">City *</label>
                      <select
                        value={city}
                        disabled={!province}
                        onChange={(e) => {
                          setCity(e.target.value);
                          setArea('');
                          setCustomArea('');
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="">Select City...</option>
                        {cities.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Area *</label>
                      <select
                        value={area}
                        disabled={!city}
                        onChange={(e) => setArea(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="">Select Area...</option>
                        {areas.map((a) => (
                          <option key={a} value={a}>{a}</option>
                        ))}
                        <option value="__custom__">Other / Custom area...</option>
                      </select>
                    </div>
                  </div>

                  {area === '__custom__' && (
                    <div>
                      <input
                        type="text"
                        required
                        value={customArea}
                        onChange={(e) => setCustomArea(e.target.value)}
                        placeholder="Enter your locality name *"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Category</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Severity</label>
                      <select
                        value={severity}
                        onChange={(e) => setSeverity(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="warning">Warning</option>
                        <option value="critical">Critical</option>
                        <option value="info">Info</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Description &amp; Location Details *</label>
                    <textarea
                      required
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe water flow, street intersection, or pressure loss..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Your Name (Optional)</label>
                      <input
                        type="text"
                        value={reporterName}
                        onChange={(e) => setReporterName(e.target.value)}
                        placeholder="Alex M."
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">Contact (Optional)</label>
                      <input
                        type="text"
                        value={reporterContact}
                        onChange={(e) => setReporterContact(e.target.value)}
                        placeholder="Phone or email"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  {/* Map Location Picker */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-700 inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-sky-600" />
                        Pin Location
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          if (!navigator.geolocation) {
                            setError('Geolocation is not supported by your browser.');
                            return;
                          }
                          navigator.geolocation.getCurrentPosition(
                            (pos) => {
                              setPickedCoords({
                                lat: Number(pos.coords.latitude.toFixed(6)),
                                lng: Number(pos.coords.longitude.toFixed(6)),
                              });
                            },
                            () => setError('Unable to retrieve your current location.')
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] text-sky-700 hover:bg-slate-50 transition"
                      >
                        <Crosshair className="h-3 w-3" /> Use My Location
                      </button>
                    </div>
                    <AquaMap
                      pinMode={true}
                      centerCoords={areaCoords}
                      centerZoom={areaZoom}
                      markedCoords={pickedCoords ? [pickedCoords.lat, pickedCoords.lng] : null}
                      onMarkCoords={([lat, lng]) => setPickedCoords({ lat, lng })}
                      heightClass="h-56"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {pickedCoords
                          ? `Coordinates: ${pickedCoords.lat}, ${pickedCoords.lng}`
                          : 'Click map to set coordinates (optional).'}
                      </span>
                      {pickedCoords && (
                        <button
                          type="button"
                          onClick={() => setPickedCoords(null)}
                          className="text-slate-500 hover:text-slate-800 underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* R2 Photo Upload */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Photo Evidence (Optional, R2 Upload)</label>
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-xs text-slate-600 hover:border-sky-500 transition">
                      {uploading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
                          Uploading to Cloudflare R2...
                        </>
                      ) : photoUrl ? (
                        <>
                          <Camera className="h-4 w-4 text-emerald-600" />
                          Photo uploaded! Click to replace
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-4 w-4 text-sky-600" />
                          Upload photo (JPG/PNG/WebP, max 10MB)
                        </>
                      )}
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                    {photoUrl && (
                      <img src={photoUrl} alt="Uploaded preview" className="mt-2.5 h-32 w-full rounded-xl object-cover border border-slate-200" />
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || uploading}
                    className="w-full rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition shadow-sm"
                  >
                    {submitting ? 'Submitting Report...' : 'Submit Community Report'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
