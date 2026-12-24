import React from 'react';
import { MapPin } from 'lucide-react';

const ZONES = ['All', 'North District', 'Riverfront', 'Eastside Heights', 'Downtown Core', 'West End'];

interface AreaSelectorModalProps {
  currentZone: string | null;
  onSelect: (zone: string) => void;
  onClose?: () => void;
}

export default function AreaSelectorModal({ currentZone, onSelect, onClose }: AreaSelectorModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg space-y-4">
        <div className="flex items-center gap-2 text-slate-900">
          <MapPin className="h-5 w-5 text-sky-600" />
          <h2 className="text-base font-bold">Select Your Area / Zone</h2>
        </div>
        <p className="text-xs text-slate-500">
          Choose your neighborhood to focus the live alert feed, map, and report form.
        </p>

        <div className="grid grid-cols-2 gap-2">
          {ZONES.map((zone) => (
            <button
              key={zone}
              type="button"
              onClick={() => onSelect(zone)}
              className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                currentZone === zone
                  ? 'border-sky-600 bg-sky-50 text-sky-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {zone === 'All' ? 'All Areas' : zone}
            </button>
          ))}
        </div>

        {onClose && (
          <div className="pt-2 text-right">
            <button
              type="button"
              onClick={onClose}
              className="text-xs text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
