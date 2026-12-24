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
  centerZoom?: number;
  pinMode?: boolean;
  markedCoords?: [number, number] | null;
  onMarkCoords?: (coords: [number, number]) => void;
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
  centerZoom = 13,
  pinMode = false,
  markedCoords = null,
  onMarkCoords,
  onPick,
  heightClass = 'h-[420px]',
}: AquaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.CircleMarker | null>(null);
  const markedMarkerRef = useRef<L.Marker | null>(null);
  const pinModeRef = useRef(pinMode);
  const onMarkCoordsRef = useRef(onMarkCoords);

  useEffect(() => {
    pinModeRef.current = pinMode;
  }, [pinMode]);

  useEffect(() => {
    onMarkCoordsRef.current = onMarkCoords;
  }, [onMarkCoords]);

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

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      if (pinModeRef.current && onMarkCoordsRef.current) {
        onMarkCoordsRef.current([lat, lng]);
      } else if (onPick) {
        onPick(lat, lng);
      }
    });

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
      markedMarkerRef.current = null;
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
    map.flyTo(centerCoords, centerZoom, { duration: 0.7 });
  }, [centerCoords, centerZoom, focusedPin]);

  // Fly to focused pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedPin) return;
    map.flyTo([focusedPin.lat, focusedPin.lng], 14, { duration: 0.6 });
  }, [focusedPin]);

  // Render draggable markedCoords pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (markedMarkerRef.current) {
      markedMarkerRef.current.remove();
      markedMarkerRef.current = null;
    }

    if (markedCoords) {
      const icon = L.divIcon({
        className: '',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#0284c7;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.4);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const marker = L.marker(markedCoords, { draggable: true, icon }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onMarkCoordsRef.current?.([Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6))]);
      });
      markedMarkerRef.current = marker;
    }
  }, [markedCoords]);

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
    <div className="relative">
      {pinMode && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[500] rounded-full bg-slate-900/90 px-3.5 py-1 text-[11px] font-medium text-white shadow-sm whitespace-nowrap">
          Click map to drop pin · Drag marker to fine-tune
        </div>
      )}
      <div
        ref={containerRef}
        className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-white z-0 ${
          pinMode ? 'cursor-crosshair' : ''
        }`}
      />
    </div>
  );
}
