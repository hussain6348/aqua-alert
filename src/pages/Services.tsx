import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Phone,
  ShoppingBag,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import BookingForm from '../components/BookingForm';
import { ServiceDetailView } from '../components/ServiceDetailView';
import { getStoredBusinessInfo } from '../lib/businessInfo';
import { parseJsonResponse } from '../lib/safeJson';
import { clientConfig } from '../config/client';
import { formatServicePrice, isCustomPricedService } from '../lib/pricing';
import { getCardAspectClass } from '../lib/types';

const SERVICE_IMAGE_FALLBACK =
  'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=75';

export const FALLBACK_SERVICES: any[] = [];

function resolveServiceImage(service: any): string {
  const raw =
    (Array.isArray(service?.images) && service.images[0]) ||
    service?.image ||
    service?.image_path ||
    '';
  if (!raw || raw.includes('test-shirt') || raw.includes('default-client')) {
    return SERVICE_IMAGE_FALLBACK;
  }
  return raw;
}

export default function Services() {
  const [selectedService, setSelectedService] = useState<any>(null);
  const [detailsService, setDetailsService] = useState<any>(null);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage]);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState("");

  // Business info sync
  const [businessInfo, setBusinessInfo] = useState(() => {
    const stored = getStoredBusinessInfo();
    const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', PKR: 'Rs.', AED: 'AED ', CAD: '$', AUD: '$' };
    const currCode = stored.currency || 'USD';
    const currSym = stored.currencySymbol || symbols[currCode] || '$';
    return {
      ...stored,
      name: stored.name || clientConfig.businessName || 'Huzada Booking',
      tagline: stored.tagline || clientConfig.tagline || 'Professional Appointments Tailored to You',
      whatsapp: stored.whatsapp || clientConfig.whatsappNumber,
      currency: currCode,
      currencySymbol: currSym,
      phone: stored.phone || '',
      address: stored.address || '',
      logo: stored.logo || stored.imageSlots?.logo,
    };
  });

  // Services data sync
  const [services, setServices] = useState<any[]>([]);

  useEffect(() => {
    const handleStorageChange = () => {
      const stored = getStoredBusinessInfo();
      const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', PKR: 'Rs.', AED: 'AED ', CAD: '$', AUD: '$' };
      const currCode = stored.currency || 'USD';
      const currSym = stored.currencySymbol || symbols[currCode] || '$';
      setBusinessInfo({
        ...stored,
        name: stored.name || clientConfig.businessName || 'Huzada Booking',
        tagline: stored.tagline || clientConfig.tagline || 'Professional Appointments Tailored to You',
        whatsapp: stored.whatsapp || clientConfig.whatsappNumber,
        currency: currCode,
        currencySymbol: currSym,
        phone: stored.phone || '',
        address: stored.address || '',
        logo: stored.logo || stored.imageSlots?.logo,
      });

      try {
        const saved = localStorage.getItem('huzada_booking_services');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setServices(
              parsed.map((s: any) => ({
                ...s,
                images: Array.isArray(s.images) && s.images.length > 0
                  ? s.images
                  : (s.image ? [s.image] : []),
                duration_minutes: parseInt(String(s.duration || s.duration_minutes || 30), 10) || 30,
              }))
            );
          }
        }
      } catch {
        // Safe ignore
      }
    };

    window.addEventListener('storage', handleStorageChange);

    fetch(`/api/services?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => parseJsonResponse(res))
      .then((data: any) => {
        if (Array.isArray(data)) {
          setServices(
            data.map((s: any) => ({
              ...s,
              images: Array.isArray(s.images) && s.images.length > 0
                ? s.images
                : (s.image ? [s.image] : []),
              duration_minutes: parseInt(String(s.duration || s.duration_minutes || 30), 10) || 30,
            }))
          );
        }
      })
      .catch(() => {});

    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Safely extract and memoize unique categories to prevent render cycling
  const categories = useMemo(() => {
    return [
      "All",
      ...Array.from(
        new Set(
          (services || [])
            .map(s => s?.category?.trim())
            .filter(c => c && c !== "")
        )
      )
    ];
  }, [services]);

  const filteredServices = useMemo(() => {
    return (services || []).filter((s) => {
      const matchesCategory = activeCategory === "All" || s?.category?.trim() === activeCategory;
      
      const query = searchQuery.toLowerCase();
      const titleMatch = (s?.title || s?.name || "").toLowerCase().includes(query);
      const descMatch = (s?.description || "").toLowerCase().includes(query);
      const matchesSearch = !searchQuery || titleMatch || descMatch;
      
      return matchesCategory && matchesSearch;
    });
  }, [services, activeCategory, searchQuery]);

  return (
    <>
      <div className="min-h-[100dvh] flex flex-col bg-[var(--theme-bg)] text-[var(--theme-text)] selection:bg-[var(--theme-primary)] selection:text-[var(--theme-on-primary)] relative overflow-hidden">
        {/* ── Zero-Dependency CSS Theme Variables Layer ───────────────────────── */}
        <style>{`
          :root {
            --theme-primary: #0f172a;
            --theme-primary-hover: #1e293b;
            --theme-accent: var(--theme-primary);
            --theme-accent-soft: color-mix(in srgb, var(--theme-primary) 12%, transparent);
            --theme-surface: color-mix(in srgb, var(--theme-text) 4%, var(--theme-bg));
            --theme-surface-subtle: color-mix(in srgb, var(--theme-text) 8%, var(--theme-bg));
            --theme-surface-translucent: color-mix(in srgb, var(--theme-bg) 94%, transparent);
            --theme-bg: #f8fafc;
            --theme-text: #0f172a;
            --theme-text-muted: color-mix(in srgb, var(--theme-text) 70%, transparent);
            --theme-text-subtle: color-mix(in srgb, var(--theme-text) 50%, transparent);
            --theme-on-primary: var(--theme-bg);
            --theme-on-primary-muted: color-mix(in srgb, var(--theme-bg) 75%, transparent);
            --theme-on-primary-border: color-mix(in srgb, var(--theme-bg) 20%, transparent);
            --theme-border: color-mix(in srgb, var(--theme-text) 15%, transparent);
            --theme-border-strong: color-mix(in srgb, var(--theme-text) 25%, transparent);
            --theme-radius: 0.75rem;
            --theme-radius-inner: 0.5rem;
            --font-display: 'Cormorant Garamond', Georgia, serif;
            --font-body: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          }

          html { scroll-padding-top: 80px; scroll-behavior: smooth; }

          body {
            font-family: var(--font-body);
          }

          .font-editorial { font-family: var(--font-display); }

          @keyframes radar-ping {
            0% { transform: scale(1); opacity: 0.6; }
            100% { transform: scale(1.5); opacity: 0; }
          }
          .btn-radar {
            position: relative;
            isolation: isolate;
          }
          .btn-radar::after {
            content: '';
            position: absolute;
            inset: 0;
            border: 2px solid var(--theme-primary);
            border-radius: inherit;
            animation: radar-ping 2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
            z-index: -1;
            pointer-events: none;
          }
        `}</style>

        {/* ── ZONE 1: TOP NAVIGATION ────────────────────────────────────────── */}
        <header
          className="fixed top-0 left-0 right-0 z-40 backdrop-blur-md border-b transition-[background-color,border-color] transform-gpu"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--theme-bg) 75%, transparent)',
            borderColor: 'color-mix(in srgb, var(--theme-text) 10%, transparent)'
          }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors group"
            >
              <div className="p-2 rounded-full bg-[var(--theme-surface)] border border-[var(--theme-border)] group-hover:border-[var(--theme-primary)] transition-colors shadow-xs">
                <ArrowLeft className="w-4 h-4 text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors" stroke="currentColor" />
              </div>
              <span className="hidden sm:inline">Back to Home</span>
            </Link>

            <div className="flex items-center gap-3">
              {(businessInfo.imageSlots?.logo?.trim() || businessInfo.logo?.trim()) && (
                <img
                  src={businessInfo.imageSlots?.logo?.trim() || businessInfo.logo?.trim()}
                  alt={businessInfo.name}
                  className="h-8 w-auto max-w-[140px] object-contain shrink-0"
                />
              )}
              <span className="font-editorial text-lg sm:text-xl font-bold text-[var(--theme-text)] truncate max-w-[200px] sm:max-w-xs">
                {businessInfo.name}
              </span>
            </div>

            <div className="text-right">
              <span className="text-xs uppercase tracking-wider font-bold text-[var(--theme-primary)]">
                Catalog
              </span>
            </div>
          </div>
        </header>

        {/* ── ZONE 2: SCROLLABLE MIDDLE & CATALOG CONTENT ────────────────────── */}
        <main className="flex-grow flex flex-col max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[100px] pb-10 sm:pb-16 w-full">
          {/* Header Banner */}
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
            <span className="inline-block text-xs uppercase tracking-[0.2em] font-bold text-[var(--theme-primary)] mb-3">
              Complete Offerings
            </span>
            <h1 className="font-editorial text-3xl sm:text-5xl font-bold tracking-tight text-[var(--theme-text)]">
              Services Catalog
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[var(--theme-text-muted)] leading-relaxed">
              Explore our complete menu of professional appointments and bespoke care options.
            </p>
          </div>

          {/* SEARCH BAR */}
          <div className="relative mb-6">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none opacity-50">
              <Search className="h-5 w-5 text-[var(--theme-text)]" />
            </div>
            <input
              type="text"
              placeholder="Search services..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              className="w-full pl-11 pr-12 py-3 bg-transparent border-2 rounded-2xl text-[var(--theme-text)] placeholder:text-[var(--theme-text)] placeholder:opacity-50 outline-none focus:ring-2 focus:ring-[var(--theme-primary)] focus:border-[var(--theme-primary)] shadow-md transition-[border-color,box-shadow]"
              style={{ borderColor: 'color-mix(in srgb, var(--theme-text) 20%, transparent)' }}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery("")}
                className="absolute inset-y-0 right-0 pr-4 flex items-center opacity-50 hover:opacity-100 transition-opacity text-[var(--theme-text)]"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Dynamic Category Pill Filters */}
          {categories.length > 1 && (
            <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap mb-10 sm:mb-12">
              {categories.map((cat) => {
                const isActive = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold rounded-full transition-[background-color,color,border-color,box-shadow] duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] shadow-md'
                        : 'bg-[var(--theme-surface)] text-[var(--theme-text)] border border-[var(--theme-border)] hover:border-[var(--theme-primary)] hover:bg-[var(--theme-surface-subtle)]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* Services Grid */}
          {filteredServices.length === 0 ? (
            <div className="w-full flex flex-col items-center justify-center py-12 px-4 pb-24 text-center">
              <div className="opacity-20 mb-4">
                <SearchX className="h-12 w-12 text-[var(--theme-text)]" />
              </div>
              <h3 className="text-lg font-bold text-[var(--theme-text)]">No services found</h3>
              <p className="mt-2 text-sm text-[var(--theme-text)] opacity-60">Try adjusting your search or selecting a different category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-6 pb-24">
              {filteredServices.map((service, idx) => {
                const imgSrc = resolveServiceImage(service);
                const priceStr = formatServicePrice(service, businessInfo.currencySymbol || '$');

                return (
                  <article
                    key={service.id || idx}
                    onClick={() => setDetailsService(service)}
                    className="group flex flex-col h-full overflow-hidden isolation-isolate rounded-[var(--theme-radius)] border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-md hover:shadow-xl hover:border-[var(--theme-primary)] transition-[box-shadow,border-color] duration-200 cursor-pointer"
                  >
                    <div
                      className={`relative ${getCardAspectClass(
                        service.imageAspectRatio || (service.id != null ? getStoredBusinessInfo()?.cardAspectRatios?.[String(service.id)] : undefined)
                      )} w-full overflow-hidden bg-[var(--theme-surface-subtle)] border-b border-[var(--theme-border)]`}
                    >
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={service.name || 'Service photo'}
                          loading="lazy"
                          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div
                          className="absolute inset-0 w-full h-full flex flex-col items-center justify-center p-3 text-center"
                          style={{ backgroundColor: 'color-mix(in srgb, var(--theme-primary) 10%, transparent)' }}
                        >
                          <ShoppingBag className="h-6 w-6 md:h-8 md:w-8 text-[var(--theme-primary)]" stroke="currentColor" aria-hidden="true" />
                          <span className="mt-1.5 text-xs font-medium text-[var(--theme-text)] line-clamp-1">
                            {service.name}
                          </span>
                        </div>
                      )}
                      {service.badge && (
                        <div
                          className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-full text-[10px] md:text-xs font-bold shadow-xs max-w-[calc(100%-1rem)] truncate border"
                          style={{
                            backgroundColor: 'var(--theme-spice, #ea580c)',
                            color: 'var(--spice-contrast-text, var(--theme-on-spice, #ffffff))',
                            borderColor: 'var(--spice-contrast-border, rgba(255, 255, 255, 0.22))',
                            boxShadow: 'var(--spice-contrast-shadow, 0 2px 10px rgba(0, 0, 0, 0.22))',
                          }}
                        >
                          {service.badge}
                        </div>
                      )}
                    </div>

                    <div className="relative z-10 flex flex-col flex-grow justify-between gap-2.5 p-2.5 sm:p-3.5">
                      <div>
                        <h2 className="font-editorial font-semibold text-[var(--theme-text)] line-clamp-2 break-words text-sm md:text-base leading-snug min-w-0">
                          {service.name}
                        </h2>
                        {priceStr && (
                          <div className="mt-2">
                            <span
                              className={
                                isCustomPricedService(service)
                                  ? 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs md:text-sm font-extrabold tracking-tight tabular-nums max-w-full truncate'
                                  : 'inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-base md:text-lg font-black tracking-tight tabular-nums max-w-full truncate'
                              }
                              style={{
                                backgroundColor: 'var(--theme-spice, #ea580c)',
                                color: 'var(--spice-contrast-text, var(--theme-on-spice, #ffffff))',
                                border: '1px solid var(--spice-contrast-border, rgba(255, 255, 255, 0.22))',
                                boxShadow: 'var(--spice-contrast-shadow, 0 2px 10px rgba(0, 0, 0, 0.22))',
                              }}
                            >
                              <span className="truncate">{priceStr}</span>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-auto pt-2.5 border-t border-[var(--theme-border)] flex flex-col gap-1.5 w-full">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedService(service);
                          }}
                          className="w-full mt-auto inline-flex min-h-[36px] md:min-h-[40px] items-center justify-center gap-1.5 md:gap-2 rounded-[var(--theme-radius)] bg-[var(--theme-primary)] px-4 py-2 text-xs font-semibold text-[var(--theme-on-primary)] whitespace-nowrap transition-colors duration-150 hover:bg-[var(--theme-primary-hover)] active:scale-[0.99] cursor-pointer"
                        >
                          <span>Book Service</span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--theme-on-primary)]" stroke="currentColor" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>

        {/* ── ZONE 3: FOOTER & BOTTOM-ZONE UI ──────────────────────────────── */}
        <footer className="border-t border-[var(--theme-border)] bg-[var(--theme-surface)] py-10 pb-24 mt-auto print:hidden">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-8">
            <div>
              <Link to="/" className="font-editorial text-xl font-semibold text-[var(--theme-text)] whitespace-nowrap">
                {businessInfo.name}
              </Link>
              <p className="mt-1 text-xs text-[var(--theme-text-muted)] tabular-nums">
                {businessInfo.address ? `${businessInfo.address} · ` : ''}
                {businessInfo.phone}
              </p>
            </div>

            <p className="text-xs text-[var(--theme-text-subtle)] tabular-nums">
              &copy; {new Date().getFullYear()} {businessInfo.name}. All rights reserved.
            </p>
          </div>

          <div className="w-full shrink-0 relative z-10 flex justify-center pt-8 mt-6 border-t border-[var(--theme-border)]">
            <a 
              href="https://huzada.com" 
              target="_blank" 
              rel="noopener noreferrer"
              aria-label="Powered by Huzada Tech"
              className="group relative isolation-isolate flex items-center gap-1.5 md:gap-2 text-[var(--theme-text)] opacity-30 hover:opacity-100 transition-opacity duration-500 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-text)] rounded-sm before:absolute before:inset-[-12px] before:content-['']"
            >
              {/* LHS: ASYNC JPEG WITH WEBKIT BLEND ISOLATION */}
              <div className="shrink-0 transform-gpu group-hover:scale-110 transition-transform duration-500 flex items-center justify-center">
                <img 
                  src="/huzadalogo.jpeg" 
                  alt="Huzada Tech Logo" 
                  width="20"
                  height="20"
                  loading="lazy"
                  decoding="async"
                  className="w-4 h-4 md:w-5 md:h-5 object-contain mix-blend-multiply dark:invert dark:mix-blend-screen" 
                />
              </div>
              {/* RHS: AGENCY TEXT with leading-none for optical centering */}
              <span className="text-[9px] md:text-[10px] font-bold tracking-[0.25em] leading-none whitespace-nowrap">
                POWERED BY HUZADA TECH
              </span>
            </a>
          </div>
        </footer>
      </div>

      {/* Floating Action Button: Call Phone */}
      {businessInfo?.phone && (
        <a
          href={`tel:${businessInfo.phone.toString().replace(/[^0-9+]/g, '')}`}
          className="!fixed !bottom-8 !right-6 md:!bottom-10 md:!right-8 !left-auto !m-0 !z-40 flex items-center justify-center w-14 h-14 bg-[var(--theme-primary)] text-[var(--theme-on-primary)] rounded-full shadow-[0_8px_30px_rgb(0,0,0,0.3)] hover:brightness-110 active:scale-95 transition-[transform,filter] duration-300 btn-radar isolate touch-manipulation cursor-pointer"
          aria-label="Call Us"
        >
          <Phone className="w-6 h-6 text-[var(--theme-on-primary)]" />
        </a>
      )}

      {/* Full-Page Service Detail View */}
      {detailsService && (
        <ServiceDetailView
          service={detailsService}
          fallbackCurrencySymbol={businessInfo?.currencySymbol || '$'}
          fallbackImage={SERVICE_IMAGE_FALLBACK}
          isLightboxOpen={Boolean(lightboxImage)}
          onClose={() => setDetailsService(null)}
          onBook={(srv) => {
            setSelectedService(srv);
            setDetailsService(null);
          }}
          onOpenLightbox={(images, index) => {
            const target = images[index] || images[0];
            if (target) {
              setLightboxImage({ src: target, alt: detailsService.name || 'Service photo' });
            }
          }}
        />
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/80 text-white flex items-center justify-center cursor-pointer"
            aria-label="Close image preview"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage.src}
            alt={lightboxImage.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-[92vw] sm:max-w-4xl object-contain rounded-xl shadow-2xl"
          />
        </div>
      )}

      {/* Booking Form Modal Overlay */}
      {selectedService && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 pt-[100px] overflow-y-auto">
          <div className="relative w-full max-w-xl my-8">
            <BookingForm
              service={selectedService}
              businessInfo={businessInfo}
              onClose={() => setSelectedService(null)}
            />
          </div>
        </div>
      )}
    </>
  );
}
