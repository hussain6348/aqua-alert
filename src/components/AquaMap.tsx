import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapPin {
  id: string | number;
  kind: 'alert' | 'report';
  title: string;
  zone: string;
  severity: string;
  status: string;
  description: string;
  lat: number;
  lng: number;
}

interface AquaMapProps {
  pins?: MapPin[];
  pickedCoords?: { lat: number; lng: number } | null;
  focusedPin?: { lat: number; lng: number } | null;
  centerCoords?: [number, number] | null;
  onPick?: (lat: number, lng: number) => void;
  heightClass?: string;
}

function severityColor(severity: string): string {
  switch (severity) {
    case 'critical':
      return '#ef4444';
    case 'warning':
      return '#f59e0b';
    case 'resolved':
      return '#10b981';
    default:
      return '#0ea5e9';
  }
}

export default function AquaMap({
  pins = [],
  pickedCoords = null,
  focusedPin = null,
  centerCoords = null,
  onPick,
  heightClass = 'h-[420px]',
}: AquaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: pickedCoords ? [pickedCoords.lat, pickedCoords.lng] : [24.8607, 67.0011],
      zoom: pickedCoords ? 13 : 11,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (onPick) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });
    }

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, []);

  // Render live pins
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (pins.length === 0) return;

    const bounds: L.LatLngExpression[] = [];
    for (const pin of pins) {
      const color = severityColor(pin.severity);
      const marker = L.circleMarker([pin.lat, pin.lng], {
        radius: 8,
        color,
        fillColor: color,
        fillOpacity: 0.75,
        weight: 2,
      });

      const safeTitle = pin.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safeZone = pin.zone.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safeDesc = pin.description.replace(/</g, '&lt;').replace(/>/g, '&gt;');

      marker.bindPopup(
        `<div style="min-width:180px;font-family:sans-serif;">
          <div style="font-size:11px;text-transform:uppercase;font-weight:700;color:${color};margin-bottom:2px;">
            ${pin.kind} • ${pin.severity} (${pin.status})
          </div>
          <div style="font-weight:700;font-size:13px;margin-bottom:2px;">${safeTitle}</div>
          <div style="font-size:11px;color:#64748b;margin-bottom:4px;">Zone: ${safeZone}</div>
          <div style="font-size:12px;color:#334155;">${safeDesc}</div>
        </div>`
      );
      marker.addTo(group);
      bounds.push([pin.lat, pin.lng]);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [32, 32], maxZoom: 14 });
    }
  }, [pins]);

  // Fly to selected area centerCoords when no specific alert pin is focused
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !centerCoords || focusedPin) return;
    map.invalidateSize();
    map.flyTo(centerCoords, 13, { duration: 0.7 });
  }, [centerCoords, focusedPin]);

  // Fly to focused pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedPin) return;
    map.flyTo([focusedPin.lat, focusedPin.lng], 14, { duration: 0.6 });
  }, [focusedPin]);

  // Render picker marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }

    if (pickedCoords) {
      pickerMarkerRef.current = L.circleMarker([pickedCoords.lat, pickedCoords.lng], {
        radius: 9,
        color: '#0ea5e9',
        fillColor: '#38bdf8',
        fillOpacity: 0.9,
        weight: 2,
      }).addTo(map);
      map.setView([pickedCoords.lat, pickedCoords.lng], Math.max(map.getZoom(), 13));
    }
  }, [pickedCoords]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-white z-0`}
    />
  );
}
