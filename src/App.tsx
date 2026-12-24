import React, { useState, useEffect, useRef } from 'react';
import { Navigate, Route, Routes, Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  Phone,
  CheckCircle2,
  X,
  ChevronLeft,
  ChevronRight,
  Maximize2
} from 'lucide-react';
import EditableImage from './components/EditableImage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { clientConfig } from './config/client';

import AITheme from './components/AITheme';
import { ServiceDetailView } from './components/ServiceDetailView';

const Admin = React.lazy(() => import('./pages/Admin').then(m => ({ default: m.Admin })));
const Services = React.lazy(() => import('./pages/Services'));
const AdminLogin = React.lazy(() => import('./components/AdminLogin').then(m => ({ default: m.AdminLogin })));
const BookingForm = React.lazy(() => import('./components/BookingForm'));

import { isAuthenticated, AUTH_CHANGE_EVENT } from './lib/auth';
import { DEFAULT_BUSINESS_INFO, getStoredBusinessInfo, saveBusinessInfo, fetchBusinessInfo, BUSINESS_INFO_UPDATED_EVENT } from './lib/businessInfo';
import { parseJsonResponse } from './lib/safeJson';
import { formatServicePrice } from './lib/pricing';
import {
  fetchThemePayload,
  determineSpiceColor,
  applyStoredThemeSnapshot,
  applyAndPersistTheme,
  clearThemeHydratingFlag,
  extractThemeData,
  shouldRevalidateThemeOnVisible,
} from './lib/themeCache';
import type { BusinessInfo, Service } from './lib/types';

export { determineSpiceColor };
export const FALLBACK_SERVICES: Service[] = [];

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  applyStoredThemeSnapshot();
}

const EMPTY_BUSINESS_INFO: BusinessInfo = {
  name: '',
  tagline: '',
  whatsapp: '',
  phone: '',
  currency: '',
  currencySymbol: '',
  address: '',
  hours: '',
  rating: '',
  reviewCount: '',
  imageSlots: {},
};

function PublicBookingPortal() {
  const [selectedService, setSelectedService] = useState<any>(null);
  const [detailsService, setDetailsService] = useState<any>(null);
  const [lightboxItem, setLightboxItem] = useState<any | null>(null);
  const [currentImageIndex, setCurrentImageIndex] = useState<number>(0);

  const [currencyCode, setCurrencyCode] = useState(() => {
    try {
      return localStorage.getItem('waas_store_currency') || 'USD';
    } catch {
      return 'USD';
    }
  });

  const [currencySymbol, setCurrencySymbol] = useState(() => {
    try {
      const code = localStorage.getItem('waas_store_currency') || 'USD';
      const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', PKR: 'Rs.', AED: 'AED ', CAD: '$', AUD: '$' };
      return symbols[code] || '$';
    } catch {
      return '$';
    }
  });

  useEffect(() => {
    const updateCurrency = () => {
      try {
        const code = localStorage.getItem('waas_store_currency') || 'USD';
        const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', PKR: 'Rs.', AED: 'AED ', CAD: '$', AUD: '$' };
        setCurrencyCode(code);
        setCurrencySymbol(symbols[code] || '$');
      } catch {
        setCurrencyCode('USD');
        setCurrencySymbol('$');
      }
    };
    updateCurrency();
    window.addEventListener('storage', updateCurrency);
    return () => window.removeEventListener('storage', updateCurrency);
  }, []);

  const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', PKR: 'Rs.', AED: 'AED ', CAD: '$', AUD: '$' };

  const formatBusinessInfo = (storedBiz: Partial<BusinessInfo>): BusinessInfo => {
    const effectiveCode = storedBiz.currency || DEFAULT_BUSINESS_INFO.currency || currencyCode || 'USD';
    const effectiveSym = storedBiz.currencySymbol || symbols[effectiveCode] || DEFAULT_BUSINESS_INFO.currencySymbol || currencySymbol || '$';

    return {
      ...DEFAULT_BUSINESS_INFO,
      ...storedBiz,
      name: storedBiz.name || DEFAULT_BUSINESS_INFO.name || clientConfig.businessName || 'Huzada Booking',
      tagline: storedBiz.tagline || DEFAULT_BUSINESS_INFO.tagline || clientConfig.tagline || 'Professional Appointments Tailored to You',
      whatsapp: storedBiz.whatsapp || DEFAULT_BUSINESS_INFO.whatsapp || clientConfig.whatsappNumber,
      phone: storedBiz.phone || DEFAULT_BUSINESS_INFO.phone || '',
      currency: effectiveCode,
      currencySymbol: effectiveSym,
      address: storedBiz.address || DEFAULT_BUSINESS_INFO.address || '',
      hours: storedBiz.hours || DEFAULT_BUSINESS_INFO.hours || '',
      rating: storedBiz.rating || DEFAULT_BUSINESS_INFO.rating || '',
      reviewCount: storedBiz.reviewCount || DEFAULT_BUSINESS_INFO.reviewCount || '',
      mapsUrl: storedBiz.mapsUrl || DEFAULT_BUSINESS_INFO.mapsUrl || '',
      promoText: storedBiz.promoText !== undefined ? storedBiz.promoText : DEFAULT_BUSINESS_INFO.promoText,
      logo: storedBiz.logo || storedBiz.imageSlots?.logo,
      imageSlots: {
        ...(DEFAULT_BUSINESS_INFO.imageSlots || {}),
        ...(storedBiz.imageSlots || {}),
      },
      heroHeadline: storedBiz.heroHeadline !== undefined && storedBiz.heroHeadline !== '' ? storedBiz.heroHeadline : DEFAULT_BUSINESS_INFO.heroHeadline,
      heroSubheadline: storedBiz.heroSubheadline !== undefined && storedBiz.heroSubheadline !== '' ? storedBiz.heroSubheadline : DEFAULT_BUSINESS_INFO.heroSubheadline,
      aboutDescription: storedBiz.aboutDescription !== undefined && storedBiz.aboutDescription !== '' ? storedBiz.aboutDescription : DEFAULT_BUSINESS_INFO.aboutDescription,
      ctaHeadline: storedBiz.ctaHeadline !== undefined && storedBiz.ctaHeadline !== '' ? storedBiz.ctaHeadline : DEFAULT_BUSINESS_INFO.ctaHeadline,
      heroImage: storedBiz.heroImage || storedBiz.imageSlots?.hero || '',
      heroImage2: storedBiz.heroImage2 || storedBiz.imageSlots?.hero2 || '',
      heroImage3: storedBiz.heroImage3 || storedBiz.imageSlots?.hero3 || '',
    };
  };

  // 1. THE HYDRATION MANDATE: businessInfo initialized immediately from stored/initial data for zero-flicker frame-0 paint
  const [businessInfo, setBusinessInfo] = useState<BusinessInfo>(() => {
    return formatBusinessInfo(getStoredBusinessInfo());
  });
  const [isBusinessInfoLoaded, setIsBusinessInfoLoaded] = useState<boolean>(false);
  const [isThemeHydrated, setIsThemeHydrated] = useState<boolean>(false);

  // 4. THE GLOBAL BRIDGE: activeThemeId state for storefront synchronization
  const [activeThemeId, setActiveThemeId] = useState<string>('1');

  // 3. THE ASYNC FETCH & DOUBLE-READ GUARD + MOUNT CLEANUP
  const hasFetched = useRef<boolean>(false);
  const isMounted = useRef<boolean>(true);

  useEffect(() => {
    isMounted.current = true;

    if (hasFetched.current) return;
    hasFetched.current = true;

    const loadBusinessInfo = async () => {
      try {
        const earlyPromise = typeof window !== 'undefined' ? (window as any).__WAAS_BIZ_PROMISE__ : null;
        if (earlyPromise && typeof window !== 'undefined') {
          delete (window as any).__WAAS_BIZ_PROMISE__;
        }
        const res = earlyPromise
          ? await earlyPromise
          : await fetch(`/api/business-info?t=${Date.now()}`, { cache: 'no-store' });
        const data = await parseJsonResponse(res);
        if (data?.success && data?.businessInfo && isMounted.current) {
          const formatted = formatBusinessInfo(data.businessInfo);
          saveBusinessInfo(formatted);
          setBusinessInfo(formatted);
          return;
        }
        const remoteData = await fetchBusinessInfo();
        if (isMounted.current) {
          setBusinessInfo(formatBusinessInfo(remoteData || getStoredBusinessInfo()));
        }
      } catch (err) {
        console.warn('[WaaS] Business info hydration failed, applying fallback:', err);
        // 4. THE FALLBACK GATE: If error thrown, update with getStoredBusinessInfo()
        if (isMounted.current) {
          setBusinessInfo(formatBusinessInfo(getStoredBusinessInfo()));
        }
      } finally {
        if (isMounted.current) {
          setIsBusinessInfoLoaded(true);
        }
      }
    };

    loadBusinessInfo();

    return () => {
      isMounted.current = false;
    };
  }, []);

  // Initial background hydration for theme CSS variables (Single-Mount Animation Shield: no setActiveThemeId call)
  useEffect(() => {
    const hydrateThemeCss = async () => {
      try {
        const raw = await fetchThemePayload();
        const themeData = extractThemeData(raw);
        if (themeData && isMounted.current) {
          applyAndPersistTheme(themeData, true);
        }
      } catch (err) {
        console.warn('[WaaS] Failed to hydrate theme CSS variables:', err);
      } finally {
        clearThemeHydratingFlag();
        if (isMounted.current) {
          setIsThemeHydrated(true);
        }
      }
    };

    hydrateThemeCss();
  }, []);

  useEffect(() => {
    if (!isBusinessInfoLoaded || !isThemeHydrated) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        (window as any).__openWaasCurtain?.();
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [isBusinessInfoLoaded, isThemeHydrated]);

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<BusinessInfo>;
      if (custom.detail && isMounted.current) {
        setBusinessInfo(formatBusinessInfo(custom.detail));
      }
    };
    window.addEventListener(BUSINESS_INFO_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(BUSINESS_INFO_UPDATED_EVENT, handleUpdate);
  }, [currencyCode, currencySymbol]);

  // Synchronize document title with active business name & tagline
  useEffect(() => {
    if (typeof document !== 'undefined' && businessInfo.name && businessInfo.name.trim() !== '') {
      document.title = businessInfo.tagline
        ? `${businessInfo.name} | ${businessInfo.tagline}`
        : businessInfo.name;
    }
  }, [businessInfo.name, businessInfo.tagline]);

  // 4. THE GLOBAL BRIDGE - LISTENER (STOREFRONT): Instant two-way synchronization
  useEffect(() => {
    const handleThemeUpdated = async (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      const verifiedId = customEvent.detail ? String(customEvent.detail) : '1';

      if (isMounted.current) {
        setActiveThemeId(verifiedId);
      }

      // Re-fetch theme data to update document CSS variables dynamically without page refresh
      try {
        const raw = await fetchThemePayload(true);
        const themeData = extractThemeData(raw);
        if (themeData) {
          applyAndPersistTheme(themeData, false);
        }
      } catch (err) {
        console.warn('[WaaS] Failed to update theme CSS variables on event:', err);
      }
    };

    window.addEventListener('WAAS_THEME_UPDATED', handleThemeUpdated);
    return () => {
      window.removeEventListener('WAAS_THEME_UPDATED', handleThemeUpdated);
    };
  }, []);

  const [services, setServices] = useState<any[]>([]);
  const servicesRef = useRef(services);
  servicesRef.current = services;

  useEffect(() => {
    // Background hydration from API with cache-busting and no-store
    fetch(`/api/services?t=${Date.now()}`, { cache: 'no-store' })
      .then(res => parseJsonResponse(res))
      .then((data: any) => {
        if (isMounted.current && Array.isArray(data)) {
          setServices(
            data.map((s: any) => ({
              ...s,
              images: Array.isArray(s.images) && s.images.length > 0
                ? s.images
                : (s.image ? [s.image] : []),
              duration_minutes: parseInt(String(s.duration || s.duration_minutes || 30), 10) || 30,
              duration: String(s.duration ?? (s.duration_minutes ? `${s.duration_minutes} mins` : '30 mins')),
            }))
          );
        }
      })
      .catch(() => {
        // On network error or non-200 response, preserve existing state—do NOT wipe real loaded services to [] or load localStorage mock ghosts
      });
  }, []);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (!lightboxItem) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
      } else if (e.key === 'ArrowLeft' && lightboxItem.images?.length > 1) {
        setCurrentImageIndex(prev =>
          prev === 0 ? lightboxItem.images.length - 1 : prev - 1
        );
      } else if (e.key === 'ArrowRight' && lightboxItem.images?.length > 1) {
        setCurrentImageIndex(prev =>
          prev === lightboxItem.images.length - 1 ? 0 : prev + 1
        );
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxItem]);

  // Listen for AITheme booking trigger events
  useEffect(() => {
    const handleBookingEvent = (e: Event) => {
      const ce = e as CustomEvent;
      const detail = ce.detail;

      let requestedName = '';
      if (typeof detail === 'string') {
        requestedName = detail;
      } else if (detail && typeof detail === 'object') {
        requestedName = detail.service || detail.serviceName || detail.name || detail.id || '';
      }

      const activeList = Array.isArray(servicesRef.current) && servicesRef.current.length > 0 ? servicesRef.current : [];

      if (!requestedName) {
        setSelectedService(activeList[0] || {
          id: `custom-${Date.now()}`,
          name: 'General Consultation',
          price: 0,
          duration: '30 mins',
          duration_minutes: 30,
        });
        return;
      }

      const matched = activeList.find((s: any) =>
        s.id?.toLowerCase() === requestedName.toLowerCase() ||
        s.name?.toLowerCase().includes(requestedName.toLowerCase()) ||
        requestedName.toLowerCase().includes(s.name?.toLowerCase())
      );

      setSelectedService(matched || {
        id: `custom-${Date.now()}`,
        name: requestedName,
        price: (detail && typeof detail === 'object' && detail.price) ? Number(detail.price) : 0,
        duration_minutes: 30,
      });
    };

    // Declarative attribute fallback: <button data-waas-book="Service Name">
    const handleDeclarativeClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement)?.closest('[data-waas-book]') as HTMLElement | null;
      if (target) {
        e.preventDefault();
        const serviceName = target.getAttribute('data-waas-book') || target.innerText.trim();
        window.dispatchEvent(
          new CustomEvent('open-master-booking', { detail: { service: serviceName } })
        );
      }
    };

    const handleDetailsEvent = (e: Event) => {
      const ce = e as CustomEvent;
      if (ce.detail?.service) {
        setDetailsService(ce.detail.service);
      }
    };

    const handleImageEvent = (e: Event) => {
      const ce = e as CustomEvent;
      if (ce.detail) {
        setLightboxItem({
          name: ce.detail.alt || ce.detail.name || 'Service Photo',
          images: ce.detail.images || (ce.detail.src ? [ce.detail.src] : []),
        });
        setCurrentImageIndex(0);
      }
    };

    window.addEventListener('open-master-booking', handleBookingEvent);
    window.addEventListener('open-master-details', handleDetailsEvent);
    window.addEventListener('open-master-image', handleImageEvent);
    document.addEventListener('open-master-booking', handleBookingEvent);
    document.addEventListener('open-master-details', handleDetailsEvent);
    document.addEventListener('open-master-image', handleImageEvent);
    document.addEventListener('click', handleDeclarativeClick);

    return () => {
      window.removeEventListener('open-master-booking', handleBookingEvent);
      window.removeEventListener('open-master-details', handleDetailsEvent);
      window.removeEventListener('open-master-image', handleImageEvent);
      document.removeEventListener('open-master-booking', handleBookingEvent);
      document.removeEventListener('open-master-details', handleDetailsEvent);
      document.removeEventListener('open-master-image', handleImageEvent);
      document.removeEventListener('click', handleDeclarativeClick);
    };
  }, []);


  const handleOpenLightbox = (srv: any) => {
    const imgs = Array.isArray(srv.images) && srv.images.length > 0
      ? srv.images
      : (srv.image ? [srv.image] : []);
    setLightboxItem({ ...srv, images: imgs });
    setCurrentImageIndex(0);
  };

  const effectiveCurrencyCode = businessInfo.currency || currencyCode || 'USD';
  const effectiveCurrencySymbol = businessInfo.currencySymbol || symbols[effectiveCurrencyCode] || currencySymbol || '$';

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--theme-bg)] font-sans text-[var(--theme-text)] selection:bg-[var(--theme-primary)] selection:text-[var(--theme-on-primary)] relative">
      {/* WaaS Master Theme Storefront */}
      {isBusinessInfoLoaded && isThemeHydrated ? (
        <ErrorBoundary fallback={null}>
          <AITheme
            key={activeThemeId}
            services={services}
            businessInfo={businessInfo}
            isBusinessInfoLoaded={isBusinessInfoLoaded}
          />
        </ErrorBoundary>
      ) : null}




      {/* High-Fidelity Interactive Lightbox Overlay */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-[100] bg-zinc-950/90 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6 select-none animate-in fade-in duration-200"
          onClick={() => setLightboxItem(null)}
        >
          {/* Top Bar */}
          <div
            className="w-full max-w-6xl flex items-center justify-between text-white z-10"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base text-white truncate">
                  {lightboxItem.name}
                </h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5 min-w-0 break-words">
                  {lightboxItem.category} · {formatServicePrice(lightboxItem, businessInfo?.currencySymbol || effectiveCurrencySymbol)} · {/^\d+$/.test(String(lightboxItem.duration ?? '').trim()) ? `${lightboxItem.duration} mins` : String(lightboxItem.duration || (lightboxItem.duration_minutes ? `${lightboxItem.duration_minutes} mins` : '30 mins'))}
                </p>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              className="w-10 h-10 rounded-full bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              title="Close gallery (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Centered Image Stage */}
          <div
            className="relative flex-1 w-full max-w-6xl flex items-center justify-center my-2 sm:my-4"
            onClick={e => e.stopPropagation()}
          >
            {/* Left navigation arrow */}
            {lightboxItem.images && lightboxItem.images.length > 1 && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setCurrentImageIndex(prev =>
                    prev === 0 ? lightboxItem.images.length - 1 : prev - 1
                  );
                }}
                className="absolute left-2 sm:left-4 z-20 w-11 h-11 rounded-full bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/80 text-white flex items-center justify-center transition-[transform,background-color] cursor-pointer shadow-xl hover:scale-105"
                title="Previous image (Left Arrow)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* Scaled Image */}
            <div className="relative max-h-[72vh] max-w-full flex items-center justify-center overflow-hidden rounded-2xl border border-zinc-800/80 bg-black/40 shadow-2xl">
              <img
                src={lightboxItem.images[currentImageIndex] || lightboxItem.images[0]}
                alt={`${lightboxItem.name} photo ${currentImageIndex + 1}`}
                className="max-h-[72vh] max-w-[85vw] sm:max-w-4xl object-contain rounded-xl select-none"
              />
            </div>

            {/* Right navigation arrow */}
            {lightboxItem.images && lightboxItem.images.length > 1 && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  setCurrentImageIndex(prev =>
                    prev === lightboxItem.images.length - 1 ? 0 : prev + 1
                  );
                }}
                className="absolute right-2 sm:right-4 z-20 w-11 h-11 rounded-full bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/80 text-white flex items-center justify-center transition-[transform,background-color] cursor-pointer shadow-xl hover:scale-105"
                title="Next image (Right Arrow)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Bottom Bar: Thumbnails & Counter */}
          <div
            className="w-full max-w-6xl flex flex-col items-center gap-2.5 z-10"
            onClick={e => e.stopPropagation()}
          >
            {lightboxItem.images && lightboxItem.images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto max-w-md py-1 px-2 no-scrollbar">
                {lightboxItem.images.map((img: string, i: number) => (
                  <button
                    key={`${img}-${i}`}
                    type="button"
                    onClick={() => setCurrentImageIndex(i)}
                    className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-[transform,opacity,border-color] cursor-pointer shrink-0 ${
                      i === currentImageIndex
                        ? 'border-white scale-105 ring-2 ring-white/30'
                        : 'border-zinc-800 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="bg-zinc-900/90 border border-white/10 px-3.5 py-1 rounded-full text-xs font-mono text-zinc-300">
              {currentImageIndex + 1} / {lightboxItem.images?.length || 1}
            </div>
          </div>
        </div>
      )}



      {/* Full-Page Service Detail View */}
      {detailsService && (
        <ServiceDetailView
          service={detailsService}
          fallbackCurrencySymbol={businessInfo?.currencySymbol || effectiveCurrencySymbol}
          isLightboxOpen={Boolean(lightboxItem)}
          onClose={() => setDetailsService(null)}
          onBook={(srv) => {
            setSelectedService(srv);
            setDetailsService(null);
          }}
          onOpenLightbox={(images, index) => {
            setCurrentImageIndex(index);
            setLightboxItem({ ...detailsService, images });
          }}
        />
      )}

      {selectedService && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 pt-[100px] overflow-y-auto">
          <div className="relative w-full max-w-xl my-8">
            <React.Suspense fallback={<div className="p-8 text-center text-white">Loading booking...</div>}>
              <BookingForm
                service={selectedService}
                businessInfo={businessInfo}
                onClose={() => setSelectedService(null)}
              />
            </React.Suspense>
          </div>
        </div>
      )}
    </div>
  );
}

function ProtectedAdminRoute() {
  const [authed, setAuthed] = useState(() => isAuthenticated());

  useEffect(() => {
    const handleAuthChange = () => {
      setAuthed(isAuthenticated());
    };
    window.addEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, handleAuthChange);
  }, []);

  return (
    <React.Suspense fallback={<div className="min-h-screen bg-zinc-950 flex items-center justify-center text-white">Loading...</div>}>
      {!authed ? <AdminLogin onSuccess={() => setAuthed(true)} /> : <Admin onLogout={() => setAuthed(false)} />}
    </React.Suspense>
  );
}

export default function App() {
  useEffect(() => {
    let isMounted = true;

    const fetchHydratedData = async (forceRefresh = false, suppressTransition = true) => {
      try {
        const raw = await fetchThemePayload(forceRefresh);
        const themeData = extractThemeData(raw);
        if (!isMounted || !themeData) return;
        applyAndPersistTheme(themeData, suppressTransition);
      } catch (err) {
        console.warn('[WaaS] Hydration skipped:', err);
      } finally {
        clearThemeHydratingFlag();
        if (typeof window !== 'undefined' && window.location.pathname !== '/') {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              (window as any).__openWaasCurtain?.();
            });
          });
        }
      }
    };

    // Initial fetch on mount
    fetchHydratedData(false, true);

    // BFCache Defeat: Revalidate when tab becomes visible and cached fetch is stale
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && shouldRevalidateThemeOnVisible(4000)) {
        fetchHydratedData(true, true);
      }
    };

    const handleGlobalThemeUpdate = () => {
      fetchHydratedData(true, false);
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('WAAS_THEME_UPDATED', handleGlobalThemeUpdate);
    }

    // Strict Cleanup: Prevent memory leaks
    return () => {
      isMounted = false;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('WAAS_THEME_UPDATED', handleGlobalThemeUpdate);
      }
    };
  }, []);

  return (
    <React.Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<PublicBookingPortal />} />
        <Route path="/services" element={<Services />} />
        <Route path="/admin" element={<ProtectedAdminRoute />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </React.Suspense>
  );
}


