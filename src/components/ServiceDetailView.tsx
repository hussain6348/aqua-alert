import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Calendar, ChevronLeft, ChevronRight, Clock, Maximize2 } from 'lucide-react';
import { formatServicePrice, isCustomPricedService } from '../lib/pricing';

interface ServiceDetailViewProps {
  service: any;
  fallbackCurrencySymbol?: string;
  isLightboxOpen?: boolean;
  onClose: () => void;
  onBook: (service: any) => void;
  onOpenLightbox: (images: string[], index: number) => void;
  fallbackImage?: string;
}

export function ServiceDetailView({
  service,
  fallbackCurrencySymbol = '$',
  isLightboxOpen = false,
  onClose,
  onBook,
  onOpenLightbox,
  fallbackImage = 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=75',
}: ServiceDetailViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [imageRatios, setImageRatios] = useState<Record<string, number>>({});

  useEffect(() => {
    setActiveIdx(0);
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [service?.id, service?.name]);

  useEffect(() => {
    if (!service || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLightboxOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [service, isLightboxOpen, onClose]);

  if (!service) return null;

  const images = Array.from(
    new Set(
      [
        ...(Array.isArray(service.images) ? service.images : []),
        service.image,
        service.image_path,
      ].filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    )
  );
  const gallery = images.length > 0 ? images : [fallbackImage];
  const currentImg = gallery[activeIdx] || gallery[0];
  const isCustomPrice = isCustomPricedService(service);
  const priceLabel = formatServicePrice(service, fallbackCurrencySymbol);
  const durationLabel = /^\d+$/.test(String(service.duration ?? '').trim())
    ? `${service.duration} mins`
    : String(service.duration || (service.duration_minutes ? `${service.duration_minutes} mins` : '30 mins'));

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 overflow-y-auto bg-[var(--theme-bg)] text-[var(--theme-text)] animate-in fade-in duration-200"
    >
      {/* Clean Single Sticky Top Bar */}
      <header
        className="sticky top-0 z-20 md:backdrop-blur-md border-b px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--theme-bg) 92%, transparent)',
          borderColor: 'color-mix(in srgb, var(--theme-text) 10%, transparent)',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>Back to Services</span>
        </button>

        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--theme-text-muted)] truncate max-w-[45%]">
          {service.category || 'Service'}
        </span>
      </header>

      {/* Main Full-Page Content */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Sticky Clean Media Stage */}
          <div className="lg:col-span-6 lg:sticky lg:top-20 space-y-3">
            <div
              onClick={() => onOpenLightbox(gallery, activeIdx)}
              className="group relative aspect-[4/5] w-full rounded-2xl overflow-hidden bg-[var(--theme-surface-subtle)] border cursor-pointer shadow-md"
              style={{
                borderColor: 'color-mix(in srgb, var(--theme-text) 12%, transparent)',
                ...(imageRatios[currentImg] ? { aspectRatio: String(imageRatios[currentImg]) } : {}),
              }}
              title="Click or tap to inspect full screen"
            >
              <img
                src={currentImg}
                alt={service.name || 'Service photo'}
                onLoad={(e) => {
                  const { naturalWidth, naturalHeight } = e.currentTarget;
                  if (naturalWidth > 0 && naturalHeight > 0) {
                    const clamped = Math.min(1.75, Math.max(0.75, naturalWidth / naturalHeight));
                    setImageRatios((prev) => (prev[currentImg] === clamped ? prev : { ...prev, [currentImg]: clamped }));
                  }
                }}
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]"
              />

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIdx((prev) => (prev === 0 ? gallery.length - 1 : prev - 1));
                    }}
                    aria-label="Previous image"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIdx((prev) => (prev === gallery.length - 1 ? 0 : prev + 1));
                    }}
                    aria-label="Next image"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Subtle Non-Overlapping Caption Strip */}
            <div className="flex items-center justify-between px-1 text-xs text-[var(--theme-text-muted)]">
              <button
                type="button"
                onClick={() => onOpenLightbox(gallery, activeIdx)}
                className="inline-flex items-center gap-1.5 hover:text-[var(--theme-primary)] transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                <span>Click or tap image to inspect full screen</span>
              </button>
              {gallery.length > 1 && (
                <span className="font-mono text-[11px] tabular-nums">
                  {activeIdx + 1} / {gallery.length}
                </span>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`w-16 h-20 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                      activeIdx === idx
                        ? 'border-[var(--theme-primary)] opacity-100'
                        : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${service.name || 'Service'} thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: High-Conversion Vertical Hierarchy */}
          <div className="lg:col-span-6 space-y-5">
            {/* 1. Title */}
            <h2 className="font-editorial text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[var(--theme-text)] break-words leading-snug">
              {service.name}
            </h2>

            {/* 2. Status / Category Pill */}
            <div className="flex flex-wrap items-center gap-2">
              {service.badge && (
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border"
                  style={{
                    backgroundColor: 'var(--theme-spice, #ea580c)',
                    color: 'var(--spice-contrast-text, var(--theme-on-spice, #ffffff))',
                    borderColor: 'var(--spice-contrast-border, rgba(255, 255, 255, 0.22))',
                    boxShadow: 'var(--spice-contrast-shadow, 0 2px 10px rgba(0, 0, 0, 0.22))',
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-current opacity-85" />
                  <span>{service.badge}</span>
                </span>
              )}
              <span
                className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-full border text-[var(--theme-primary)]"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--theme-primary) 10%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--theme-primary) 22%, transparent)',
                }}
              >
                {service.category || 'Service'}
              </span>
            </div>

            {/* 3. Price Readout */}
            {(() => {
              const displayPrice = priceLabel || 'Custom Quote';
              const isCustom = !priceLabel || isCustomPrice;
              return (
                <div className="flex items-center min-w-0">
                  <span
                    className={
                      isCustom
                        ? 'inline-flex items-center min-h-[38px] sm:min-h-[42px] px-4 py-1.5 rounded-lg border bg-[var(--theme-surface-subtle)] text-sm sm:text-base font-medium text-[var(--theme-text-muted)] tracking-tight tabular-nums max-w-full truncate'
                        : 'inline-flex items-center min-h-[38px] sm:min-h-[42px] px-4 py-1.5 rounded-lg border bg-[var(--theme-surface-subtle)] text-xl sm:text-2xl font-semibold font-mono text-[var(--theme-text)] tracking-tight tabular-nums max-w-full truncate'
                    }
                    style={{ borderColor: 'var(--theme-spice, #ea580c)' }}
                  >
                    <span className="truncate">{displayPrice}</span>
                  </span>
                </div>
              );
            })()}

            {/* 4. Action Row (Right below price for instant access on mobile & desktop) */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onBook(service)}
                className="flex-1 bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-bold py-3.5 px-6 rounded-xl hover:brightness-110 active:scale-[0.99] transition-[transform,filter,box-shadow] shadow-md hover:shadow-lg cursor-pointer flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>Book Service</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="sm:w-auto px-5 py-3.5 rounded-xl font-semibold text-xs sm:text-sm text-[var(--theme-text)] hover:brightness-110 transition-colors cursor-pointer"
                style={{ backgroundColor: 'color-mix(in srgb, var(--theme-text) 8%, transparent)' }}
              >
                Back to Services
              </button>
            </div>

            {/* 5. Clean Info / Timeline Card */}
            <div
              className="rounded-xl border p-4 flex items-center gap-2.5"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--theme-text) 3%, transparent)',
                borderColor: 'color-mix(in srgb, var(--theme-text) 10%, transparent)',
              }}
            >
              <Clock className="w-4 h-4 shrink-0 text-[var(--theme-primary)]" />
              <div>
                <span className="block text-[10px] font-mono uppercase tracking-wider text-[var(--theme-text-muted)]">
                  Session Timeline
                </span>
                <span className="text-xs sm:text-sm font-semibold text-[var(--theme-text)]">
                  {durationLabel}
                </span>
              </div>
            </div>

            {/* 6. Full Untruncated Description */}
            <div className="space-y-2 pt-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--theme-text)] opacity-65">
                Service Overview &amp; Details
              </h2>
              <div
                className="whitespace-pre-wrap leading-relaxed text-sm sm:text-base p-5 rounded-2xl border text-[var(--theme-text)]"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--theme-text) 3%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--theme-text) 10%, transparent)',
                }}
              >
                {service.description || 'Professional appointment session tailored to your schedule.'}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
