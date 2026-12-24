import React, { useState } from 'react';
import { MapPin } from 'lucide-react';
import { LOCATION_HIERARCHY, PROVINCES } from '../config/locations';

interface AreaSelectorModalProps {
  currentZone: string | null;
  onSelect: (zone: string) => void;
  onClose?: () => void;
}

export default function AreaSelectorModal({ currentZone, onSelect, onClose }: AreaSelectorModalProps) {
  const [province, setProvince] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [customArea, setCustomArea] = useState('');

  const cities = province ? Object.keys(LOCATION_HIERARCHY[province] || {}) : [];
  const areas = province && city ? LOCATION_HIERARCHY[province]?.[city] || [] : [];

  function handleProvinceChange(val: string) {
    setProvince(val);
    setCity('');
    setArea('');
    setCustomArea('');
  }

  function handleCityChange(val: string) {
    setCity(val);
    setArea('');
    setCustomArea('');
  }

  function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    const chosen = area === '__custom__' ? customArea.trim() : area;
    if (!chosen) return;
    onSelect(chosen);
  }

  const canConfirm = area === '__custom__' ? customArea.trim().length > 0 : area.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900">
            <MapPin className="h-5 w-5 text-sky-600" />
            <h2 className="text-base font-bold">Select Your Area</h2>
          </div>
          {currentZone && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-600">
              Current: {currentZone === 'All' ? 'All Areas' : currentZone}
            </span>
          )}
        </div>

        <p className="text-xs text-slate-500">
          Choose your Province, City, and Area to filter the live alert feed, map, and report form.
        </p>

        <form onSubmit={handleConfirm} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">1. Province / Region</label>
            <select
              value={province}
              onChange={(e) => handleProvinceChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            >
              <option value="">Select Province...</option>
              {PROVINCES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">2. City</label>
            <select
              value={city}
              disabled={!province}
              onChange={(e) => handleCityChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-sky-500 focus:outline-none"
            >
              <option value="">Select City...</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">3. Area / Locality</label>
            <select
              value={area}
              disabled={!city}
              onChange={(e) => setArea(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-sky-500 focus:outline-none"
            >
              <option value="">Select Area...</option>
              {areas.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
              <option value="__custom__">Other / Custom area...</option>
            </select>
          </div>

          {area === '__custom__' && (
            <div>
              <input
                type="text"
                value={customArea}
                onChange={(e) => setCustomArea(e.target.value)}
                placeholder="Enter your locality name"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => onSelect('All')}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
            >
              All Areas
            </button>
            <div className="flex items-center gap-2">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-3 py-2 text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={!canConfirm}
                className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition"
              >
                Confirm Area
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
