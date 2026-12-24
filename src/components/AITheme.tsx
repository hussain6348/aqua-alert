import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  Phone,
  Clock,
  ArrowUpRight,
  ShoppingBag,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';
import { EditableImage } from './EditableImage';
import { DEFAULT_BUSINESS_INFO } from '../lib/businessInfo';
import {
  fetchThemePayload,
  applyAndPersistTheme,
  clearThemeHydratingFlag,
  extractThemeData,
  shouldRevalidateThemeOnVisible,
} from '../lib/themeCache';
import { DEFAULT_HERO_IMAGE, optimizeUnsplashUrl, buildUnsplashSrcSet } from '../lib/imageOptimize';
import { formatServicePrice, isCustomPricedService } from '../lib/pricing';
import { getCardAspectClass } from '../lib/types';

// ─── Fallback image used when a service has no image ─────────────────────────
const SERVICE_IMAGE_FALLBACK =
  'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=75';

export interface ServiceItem {
  id?: string | number;
  name?: string;
  description?: string;
  price?: number | string;
  currency?: string;
  currencySymbol?: string;
  category?: string;
  image?: string;
  images?: string[];
  image_path?: string;
  duration?: string | number;
  duration_minutes?: number;
  badge?: string;
  featured?: boolean;
}

export interface BusinessInfo {
  name?: string;
  tagline?: string;
  promoText?: string;
  whatsapp?: string;
  phone?: string;
  currency?: string;
  currencySymbol?: string;
  address?: string;
  hours?: string;
  rating?: string;
  reviewCount?: string;
  mapsUrl?: string;
  imageSlots?: Record<string, string>;
  heroHeadline?: string;
  heroSubheadline?: string;
  aboutDescription?: string;
  ctaHeadline?: string;
  heroImage?: string;
  heroImage2?: string;
  heroImage3?: string;
  logo?: string;
}

interface AIThemeProps {
  services?: ServiceItem[];
  businessInfo?: Partial<BusinessInfo>;
  isBusinessInfoLoaded?: boolean;
}

function resolveServiceImage(service: ServiceItem): string {
  const raw =
    (Array.isArray(service.images) && service.images[0]) ||
    service.image ||
    service.image_path ||
    '';
  if (!raw || raw.includes('test-shirt') || raw.includes('default-client')) {
    return SERVICE_IMAGE_FALLBACK;
  }
  return raw;
}

function resolveServiceImages(service: ServiceItem, coverUrl: string): string[] {
  const valid = Array.isArray(service.images)
    ? service.images
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => Boolean(u) && !u.includes('test-shirt') && !u.includes('default-client'))
        .slice(0, 5)
    : [];
  return valid.length > 0 ? valid : [coverUrl];
}

// ─── Memory-Safe Animated Social Proof Counter ─────────────────────────────────
interface AnimatedCounterProps {
  end: number | string;
  decimals?: number;
  duration?: number;
}

const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  end,
  decimals = 0,
  duration = 1200,
}) => {
  const numericEnd = useMemo(() => {
    if (typeof end === 'number') return end;
    const parsed = parseFloat(String(end).replace(/[^0-9.]/g, ''));
    return isNaN(parsed) ? 0 : parsed;
  }, [end]);

  const shouldAnimate = useMemo(() => {
    if (typeof window === 'undefined') return false;
    if (window.innerWidth < 768) return false;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    return true;
  }, []);

  const [displayValue, setDisplayValue] = useState<number>(() =>
    shouldAnimate ? 0 : numericEnd
  );

  useEffect(() => {
    if (!shouldAnimate) {
      setDisplayValue(numericEnd);
      return;
    }

    let startTime: number | null = null;
    let frameId: number;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(easeOut * numericEnd);

      if (progress < 1) {
        frameId = requestAnimationFrame(animate);
      } else {
        setDisplayValue(numericEnd);
      }
    };

    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [numericEnd, duration, shouldAnimate]);

  return <>{displayValue.toFixed(decimals)}</>;
};

// ─── Apple-Style Blur-Fade Scroll Reveal Wrapper ──────────────────────────────
const FadeInSection = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => {
  const [isVisible, setVisible] = useState(false);
  const domRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const currentRef = domRef.current;
    if (!currentRef) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.02, rootMargin: '0px 0px 40px 0px' }
    );

    observer.observe(currentRef);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={domRef} className={`reveal-blur ${isVisible ? 'reveal-visible' : ''} ${className}`}>
      {children}
    </div>
  );
};

// ─── Cache-Safe Frosted Glass Skeleton Loader ────────────────────────────────
const GlassImage = ({
  src,
  alt,
  className,
  onClick,
}: {
  src: string;
  alt: string;
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (imgRef.current?.complete) {
      setIsLoaded(true);
    }
  }, [src]);

  const optimizedSrc = optimizeUnsplashUrl(src, 600, 75);
  const srcSet = buildUnsplashSrcSet(src, [400, 600], 75);

  return (
    <div className={`relative overflow-hidden ${className || ''}`} onClick={onClick}>
      {!isLoaded && (
        <div
          className="absolute inset-0 md:backdrop-blur-md animate-pulse z-0"
          style={{ backgroundColor: 'color-mix(in srgb, var(--theme-text) 10%, transparent)' }}
        />
      )}
      <img
        ref={imgRef}
        src={optimizedSrc}
        srcSet={srcSet}
        sizes={srcSet ? '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw' : undefined}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setIsLoaded(true)}
        className={`w-full h-full object-cover transition-opacity duration-700 ease-out z-10 relative ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};

function parseCssColorRgb(raw: string): [number, number, number] | null {
  const c = raw.trim();
  if (!c) return null;
  const rgbMatch = c.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  const hex = c.replace(/^#/, '');
  if (/^[0-9a-f]{3,4}$/i.test(hex)) {
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
    ];
  }
  if (/^[0-9a-f]{6,8}$/i.test(hex)) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return null;
}

function getMarqueeContrastColors(): { text: string; border: string } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { text: '#ffffff', border: 'rgba(255, 255, 255, 0.22)' };
  }
  const styles = window.getComputedStyle(document.documentElement);
  const bg =
    styles.getPropertyValue('--theme-spice').trim() ||
    styles.getPropertyValue('--theme-accent').trim() ||
    styles.getPropertyValue('--theme-primary').trim();
  const rgb = parseCssColorRgb(bg);
  if (!rgb) {
    return { text: '#ffffff', border: 'rgba(255, 255, 255, 0.22)' };
  }
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
  const isLight = lum > 0.196;
  return isLight
    ? { text: '#0f172a', border: 'rgba(15, 23, 42, 0.24)' }
    : { text: '#ffffff', border: 'rgba(255, 255, 255, 0.22)' };
}

export default function AITheme({ services = [], businessInfo = {}, isBusinessInfoLoaded = true }: AIThemeProps) {
  const CURRENCY_SYMBOLS: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    PKR: 'Rs.',
    AED: 'AED ',
    CAD: '$',
    AUD: '$',
  };

  const currencyCode = businessInfo.currency || 'USD';
  const currencySymbol =
    businessInfo.currencySymbol ||
    CURRENCY_SYMBOLS[currencyCode] ||
    (currencyCode === 'PKR' ? 'Rs.' : '$');

  const biz = {
    name: businessInfo.name || DEFAULT_BUSINESS_INFO.name || 'Huzada Booking',
    tagline: businessInfo.tagline || DEFAULT_BUSINESS_INFO.tagline || 'Professional Appointments Tailored to You',
    whatsapp: businessInfo.whatsapp || '',
    phone: businessInfo.phone || DEFAULT_BUSINESS_INFO.phone || '+1 (409) 256-3597',
    currency: currencyCode,
    currencySymbol: currencySymbol,
    address: businessInfo.address || DEFAULT_BUSINESS_INFO.address || '811 6th St N #200, Texas City, TX 77590',
    hours: businessInfo.hours || DEFAULT_BUSINESS_INFO.hours || 'Mon–Sat, 9:00 AM – 6:00 PM',
    rating: businessInfo.rating || DEFAULT_BUSINESS_INFO.rating || '4.9',
    reviewCount: businessInfo.reviewCount || DEFAULT_BUSINESS_INFO.reviewCount || '48+',
    mapsUrl: businessInfo.mapsUrl || DEFAULT_BUSINESS_INFO.mapsUrl || 'https://maps.google.com/',
    imageSlots: businessInfo.imageSlots || {},
  };

  const promoText =
    businessInfo?.promoText !== undefined && businessInfo?.promoText !== ''
      ? businessInfo.promoText
      : (DEFAULT_BUSINESS_INFO.promoText || '⚡ FAST & RELIABLE APPOINTMENTS • BOOK YOUR SESSION TODAY ⚡');

  const safeServices = Array.isArray(services) ? services : [];

  const categories = useMemo(() => {
    const unique = Array.from(new Set(safeServices.map((s) => s.category).filter(Boolean)));
    return unique.length > 0 ? (unique as string[]) : [];
  }, [safeServices]);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isMobileMenuOpen = isMenuOpen;
  const setIsMobileMenuOpen = setIsMenuOpen;

  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const [themeLogo, setThemeLogo] = useState<string | null>(null);
  const [marqueeContrast, setMarqueeContrast] = useState<{ text: string; border: string }>(() =>
    getMarqueeContrastColors()
  );

  useEffect(() => {
    const syncContrast = () => setMarqueeContrast(getMarqueeContrastColors());
    syncContrast();
    window.addEventListener('WAAS_THEME_UPDATED', syncContrast);
    return () => window.removeEventListener('WAAS_THEME_UPDATED', syncContrast);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchHydratedData = async (forceRefresh = false) => {
      try {
        const raw = await fetchThemePayload(forceRefresh);
        if (!isMounted || !raw) return;

        const themeData = extractThemeData(raw);
        if (themeData) {
          if (themeData.logo) setThemeLogo(themeData.logo);
          applyAndPersistTheme(themeData, true);
          setMarqueeContrast(getMarqueeContrastColors());
        }
      } catch (err) {
        console.warn('[WaaS] Hydration skipped:', err);
      } finally {
        clearThemeHydratingFlag();
      }
    };

    // Initial fetch on mount
    fetchHydratedData(false);

    // BFCache Defeat: Revalidate on foreground return when cached theme is stale
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && shouldRevalidateThemeOnVisible(4000)) {
        fetchHydratedData(true);
      }
    };

    const handleThemeUpdated = () => {
      fetchHydratedData(true);
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('WAAS_THEME_UPDATED', handleThemeUpdated);
    }

    // Strict Cleanup: Prevent memory leaks
    return () => {
      isMounted = false;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('WAAS_THEME_UPDATED', handleThemeUpdated);
      }
    };
  }, []);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeLogo =
    businessInfo?.imageSlots?.logo?.trim() ||
    businessInfo?.logo?.trim() ||
    themeLogo?.trim() ||
    '';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const iconHref = activeLogo;
    const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
    rels.forEach((rel) => {
      let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!iconHref) {
        if (link) link.remove();
        return;
      }
      if (!link) {
        link = document.createElement('link');
        link.rel = rel;
        document.head.appendChild(link);
      }
      if (link.getAttribute('href') !== iconHref) {
        link.setAttribute('href', iconHref);
      }
    });
  }, [activeLogo]);

  const uploadedSlides = [
    businessInfo?.heroImage?.trim() || biz.imageSlots?.hero?.trim() || '',
    businessInfo?.heroImage2?.trim() || biz.imageSlots?.hero2?.trim() || '',
    businessInfo?.heroImage3?.trim() || biz.imageSlots?.hero3?.trim() || '',
  ].filter(Boolean);

  const fallbackSlides = [
    DEFAULT_HERO_IMAGE,
    'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=75',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=75',
  ];

  const slideImages =
    uploadedSlides.length > 0
      ? uploadedSlides
      : isBusinessInfoLoaded
        ? fallbackSlides
        : [];

  const [hasIntersected, setHasIntersected] = useState(false);
  const [isHeroInView, setIsHeroInView] = useState(false);
  const [isDocHidden, setIsDocHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.hidden) : false
  );
  const [isTopMarqueePaused, setIsTopMarqueePaused] = useState<boolean>(false);
  const [showSecondarySlides, setShowSecondarySlides] = useState(false);
  const [isIntroAnimating, setIsIntroAnimating] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const heroRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      setIsDocHidden(Boolean(document.hidden));
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!isTopMarqueePaused || typeof window === 'undefined') return;
    const resumeMarquee = () => setIsTopMarqueePaused(false);
    window.addEventListener('scroll', resumeMarquee, { passive: true });
    window.addEventListener('touchend', resumeMarquee, { passive: true });
    window.addEventListener('touchcancel', resumeMarquee, { passive: true });
    window.addEventListener('pointerup', resumeMarquee, { passive: true });
    window.addEventListener('pointercancel', resumeMarquee, { passive: true });
    return () => {
      window.removeEventListener('scroll', resumeMarquee);
      window.removeEventListener('touchend', resumeMarquee);
      window.removeEventListener('touchcancel', resumeMarquee);
      window.removeEventListener('pointerup', resumeMarquee);
      window.removeEventListener('pointercancel', resumeMarquee);
    };
  }, [isTopMarqueePaused]);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsHeroInView(true);
      setHasIntersected(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting;
        setIsHeroInView(visible);
        if (visible) {
          setHasIntersected(true);
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!hasIntersected || isDocHidden) return;

    const secondaryTimer = setTimeout(() => {
      setShowSecondarySlides(true);
    }, 4500);

    const timer = setTimeout(() => {
      setIsIntroAnimating(false);
    }, 1500);

    return () => {
      clearTimeout(secondaryTimer);
      clearTimeout(timer);
    };
  }, [hasIntersected, isDocHidden]);

  useEffect(() => {
    if (!isHeroInView || isDocHidden || slideImages.length <= 1) return;

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setCurrentSlide((prev) => (prev + 1) % slideImages.length);
    }, 5500);

    return () => {
      clearInterval(interval);
    };
  }, [isHeroInView, isDocHidden, slideImages.length]);

  const safeSlideIndex = slideImages.length > 0 ? currentSlide % slideImages.length : 0;

  const filteredServices =
    selectedCategory === 'all'
      ? safeServices
      : safeServices.filter((s) => s.category === selectedCategory);

  const markImageFailed = (key: string) =>
    setFailedImages((prev) => ({ ...prev, [key]: true }));

  // ─── Event Bridge: Double-Dispatch on window and document ─────────────────
  const dispatchBooking = (serviceName: string) => {
    const payload = {
      service: serviceName,
      serviceName,
      name: serviceName,
      whatsapp: biz.whatsapp,
      businessName: biz.name,
    };
    window.dispatchEvent(new CustomEvent('open-master-booking', { detail: payload }));
    document.dispatchEvent(new CustomEvent('open-master-booking', { detail: payload }));
  };

  const dispatchDetails = (service: ServiceItem) => {
    const payload = { service, businessName: biz.name };
    window.dispatchEvent(new CustomEvent('open-master-details', { detail: payload }));
    document.dispatchEvent(new CustomEvent('open-master-details', { detail: payload }));
  };

  const dispatchImageOpen = (src: string, alt: string, galleryImages?: string[]) => {
    const normalizedGallery =
      Array.isArray(galleryImages) && galleryImages.length > 0 ? galleryImages.slice(0, 5) : [src];
    const payload = { src, alt, images: normalizedGallery, name: alt };
    window.dispatchEvent(new CustomEvent('open-master-image', { detail: payload }));
    document.dispatchEvent(new CustomEvent('open-master-image', { detail: payload }));
  };

  // ─── Apple TV 3D Kinetic Tilt Physics ───────────────────────────────────────
  const tiltRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tiltRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(tiltRafRef.current);
        tiltRafRef.current = null;
      }
    };
  }, []);

  const handleCardMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (typeof window === 'undefined') return;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canHover || prefersReducedMotion) return;

    const target = e.currentTarget;
    const clientX = e.clientX;
    const clientY = e.clientY;

    if (tiltRafRef.current !== null) {
      cancelAnimationFrame(tiltRafRef.current);
    }

    tiltRafRef.current = requestAnimationFrame(() => {
      tiltRafRef.current = null;
      const rect = target.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      target.style.setProperty('--mouse-x', `${x}px`);
      target.style.setProperty('--mouse-y', `${y}px`);

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const rotateX = ((y - centerY) / centerY) * -8;
      const rotateY = ((x - centerX) / centerX) * 8;
      target.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
    });
  };

  const handleCardMouseLeave = (e: React.MouseEvent<HTMLElement>) => {
    if (tiltRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(tiltRafRef.current);
      tiltRafRef.current = null;
    }
    e.currentTarget.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
  };

  return (
    <>
      <div className={`min-h-[100dvh] flex flex-col bg-[var(--theme-bg)] text-[var(--theme-text)] selection:bg-[var(--theme-primary)] selection:text-[var(--theme-on-primary)] relative${isDocHidden ? ' waas-doc-hidden' : ''}`}>
      {/* ── True Glassmorphic Sticky Header & Marquee Wrapper ──────────────── */}
      <div
        className="sticky top-0 z-40 w-full border-b transform-gpu"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--theme-bg) 94%, transparent)',
          borderColor: 'color-mix(in srgb, var(--theme-spice) 22%, color-mix(in srgb, var(--theme-text) 10%, transparent))'
        }}
      >
        {/* Subtle luminous Spice Accent hairline strip */}
        <div
          className="absolute bottom-0 left-0 right-0 h-[1px] pointer-events-none"
          style={{
            background: 'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--theme-spice) 35%, transparent) 20%, color-mix(in srgb, var(--theme-spice) 50%, transparent) 50%, color-mix(in srgb, var(--theme-spice) 35%, transparent) 80%, transparent 100%)',
          }}
        />
        {/* ── Top-Level Marquee Announcement Bar (Isolated from backdrop-filter) ── */}
        <div
          className="w-full overflow-hidden py-2 border-b select-none relative [contain:layout_paint]"
          style={{
            backgroundColor: 'var(--theme-spice, var(--theme-accent, var(--theme-primary)))',
            color: marqueeContrast.text,
            borderColor: marqueeContrast.border,
          }}
          onTouchStart={() => setIsTopMarqueePaused(true)}
          onTouchEnd={() => setIsTopMarqueePaused(false)}
          onTouchCancel={() => setIsTopMarqueePaused(false)}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse') {
              setIsTopMarqueePaused(true);
            }
          }}
          onPointerUp={() => setIsTopMarqueePaused(false)}
          onPointerCancel={() => setIsTopMarqueePaused(false)}
        >
          <div className={`animate-marquee whitespace-nowrap${isTopMarqueePaused ? ' waas-marquee-paused' : ''}`}>
            <div className="flex items-center shrink-0">
              <span className="mx-6 text-xs sm:text-sm font-semibold tracking-wider uppercase inline-flex items-center gap-3">
                {promoText}
              </span>
              <span className="mx-6 text-xs sm:text-sm font-semibold tracking-wider uppercase inline-flex items-center gap-3">
                {promoText}
              </span>
            </div>
            <div className="flex items-center shrink-0" aria-hidden="true">
              <span className="mx-6 text-xs sm:text-sm font-semibold tracking-wider uppercase inline-flex items-center gap-3">
                {promoText}
              </span>
              <span className="mx-6 text-xs sm:text-sm font-semibold tracking-wider uppercase inline-flex items-center gap-3">
                {promoText}
              </span>
            </div>
          </div>
        </div>

        {/* ── Navigation Bar ──────────────────────────────────────────────────── */}
        <header className="min-h-16 py-2.5 relative flex items-center md:backdrop-blur-md">
          <div className="w-full max-w-7xl mx-auto px-4 min-h-16 flex items-center justify-between gap-2 sm:gap-3">
            {/* Left: Logo + Business Name (flex-1 with min-w-0 flex container) */}
            <div className="min-w-0 flex-1 flex items-center gap-2 sm:gap-3">
              {activeLogo && (
                <img 
                  src={activeLogo} 
                  alt="Logo" 
                  width={160}
                  height={40}
                  className="h-8 md:h-10 w-auto max-w-[140px] md:max-w-[180px] object-contain shrink-0"
                />
              )}
              <div className="min-w-0 flex-1 py-0.5">
                <span className="block whitespace-normal break-words [overflow-wrap:anywhere] leading-normal text-sm sm:text-base md:text-lg font-bold text-[var(--theme-text)]">
                  {businessInfo?.name || 'Huzada Booking'}
                </span>
              </div>
            </div>

            {/* Center: Desktop Navigation (Hidden on mobile) */}
            <nav className="hidden lg:flex items-center justify-center gap-8 flex-none">
              <a href="#services" className="text-sm font-medium text-[var(--theme-text)] opacity-80 hover:opacity-100 transition-opacity">Services</a>
              <a href="#about" className="text-sm font-medium text-[var(--theme-text)] opacity-80 hover:opacity-100 transition-opacity">About</a>
              <a href="#contact" className="text-sm font-medium text-[var(--theme-text)] opacity-80 hover:opacity-100 transition-opacity">Contact</a>
            </nav>

            {/* Right: CTA Button & Mobile Hamburger Toggle */}
            <div className="shrink-0 lg:flex-1 flex items-center justify-end gap-2 sm:gap-2.5">
              <button
                onClick={() => dispatchBooking(safeServices[0]?.name || 'General Consultation')}
                className="shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 py-2 sm:px-5 sm:py-2.5 md:px-6 md:py-2.5 bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm md:text-base font-semibold rounded-full shadow-lg hover:brightness-110 active:scale-95 transition-[transform,filter,opacity] duration-300 isolate outline-none focus:outline-none whitespace-nowrap cursor-pointer"
                data-waas-book="Consultation"
              >
                <Calendar className="w-4 h-4 md:w-5 md:h-5 shrink-0"/>
                <span className="hidden sm:inline">Book Now</span>
                <span className="sm:hidden">Book</span>
              </button>

              {/* Mobile Hamburger Toggle Button */}
              <button
                type="button"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="shrink-0 lg:hidden relative z-50 p-2 rounded-lg text-[var(--theme-text)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors focus:outline-none cursor-pointer"
                aria-label="Toggle navigation menu"
                aria-expanded={isMenuOpen}
              >
                {isMenuOpen ? (
                  <X className="w-6 h-6 shrink-0" />
                ) : (
                  <Menu className="w-6 h-6 shrink-0" />
                )}
              </button>
            </div>
          </div>
        </header>
      </div>

      {/* Mobile Dropdown Drawer (Escaped from sticky & backdrop-blur wrapper) */}
      {isMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 h-[100dvh] w-full md:backdrop-blur-2xl p-6 flex flex-col justify-between overflow-y-auto animate-in fade-in duration-200"
          style={{ backgroundColor: 'color-mix(in srgb, var(--theme-bg) 98%, transparent)' }}
        >
          <div
            className="flex items-center justify-between pb-4 border-b gap-3"
            style={{ borderColor: 'color-mix(in srgb, var(--theme-text) 15%, transparent)' }}
          >
            <div className="min-w-0 flex-1 flex items-center gap-2 sm:gap-3">
              {activeLogo && (
                <img 
                  src={activeLogo} 
                  alt="Logo" 
                  className="h-8 w-auto max-w-[140px] object-contain shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <span className="block whitespace-normal break-words [overflow-wrap:anywhere] leading-snug py-0.5 line-clamp-2 text-sm sm:text-base font-bold text-[var(--theme-text)]">
                  {businessInfo?.name || 'Huzada Booking'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsMenuOpen(false)}
              className="shrink-0 p-2 rounded-lg text-[var(--theme-text)] hover:bg-black/5 dark:hover:bg-white/5 transition-colors focus:outline-none cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-6 h-6 shrink-0" />
            </button>
          </div>

          <div className="flex-1 py-6 flex flex-col justify-center space-y-6">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--theme-text-muted)]">
              Navigation
            </div>
            <nav className="flex flex-col space-y-4">
              {[
                { href: '#services', label: 'Services' },
                { href: '#about', label: 'About Us' },
                { href: '#contact', label: 'Contact' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMenuOpen(false)}
                  className="text-xl font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors py-2 border-b flex items-center justify-between"
                  style={{ borderColor: 'color-mix(in srgb, var(--theme-text) 15%, transparent)' }}
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="w-5 h-5 opacity-60" />
                </a>
              ))}
            </nav>

            <div className="pt-4 space-y-3">
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  dispatchBooking(safeServices[0]?.name || 'General Consultation');
                }}
                className="w-full flex items-center justify-center gap-2 py-4 px-6 rounded-xl bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold text-base shadow-lg hover:brightness-110 active:scale-95 transition-[transform,filter,opacity] cursor-pointer"
              >
                <Calendar className="w-5 h-5" />
                <span>Book Appointment</span>
              </button>

              {biz.phone && (
                <a
                  href={`tel:${biz.phone.replace(/\s+/g, '')}`}
                  onClick={() => setIsMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl border border-[var(--theme-border-strong)] text-[var(--theme-text)] font-semibold text-sm hover:border-[var(--theme-text)] transition-colors cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                  <span>Call {biz.phone}</span>
                </a>
              )}
            </div>
          </div>

          <div
            className="pt-4 pb-2 text-xs text-[var(--theme-text-subtle)] text-center border-t"
            style={{ borderColor: 'color-mix(in srgb, var(--theme-text) 15%, transparent)' }}
          >
            <p>{biz.address}</p>
            <p className="mt-1">{biz.hours}</p>
          </div>
        </div>
      )}

      <main id="top" className="flex-grow flex flex-col">
        {/* ── Hero Section (Weightless Editorial Floating Plane with Sculpted Rounded Bottom) ────── */}
        <section
          className="relative w-full overflow-hidden rounded-b-[28px] sm:rounded-b-[36px] min-h-[380px] sm:min-h-[460px] lg:min-h-[540px] flex items-start border-b"
          style={{
            borderColor: 'color-mix(in srgb, var(--theme-spice) 25%, color-mix(in srgb, var(--theme-border) 40%, transparent))',
            boxShadow: '0 24px 60px -15px rgba(0,0,0,0.5), 0 0 0 1px color-mix(in srgb, var(--theme-spice) 12%, transparent)',
            '--shading-base': '#ffffff',
} as React.CSSProperties}
        >
          {/* Full-Bleed Slideshow Background Layer */}
          <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none z-0 [contain:layout_paint]">
            {/* Themed gradient & aurora fallback layer */}
            <div className="absolute inset-0 bg-gradient-to-br from-[var(--theme-surface)] to-[var(--theme-bg)] z-0" />

            {/* HARDWARE-ACCELERATED NEON PATTERN (Desktop only to keep 360px scroll lightweight) */}
            <div
              className="hidden md:block absolute inset-0 pointer-events-none z-0"
              style={{
                backgroundImage: `radial-gradient(color-mix(in srgb, var(--theme-primary) 70%, transparent) 2px, transparent 2px)`,
                backgroundSize: '32px 32px',
                transform: 'translateZ(0)',
                opacity: 0.35,
                WebkitMaskImage: 'radial-gradient(ellipse at center, black 40%, transparent 80%)',
              }}
            />

            {/* Aurora Glow Blobs */}
            <div className="hidden md:block absolute inset-0 overflow-hidden pointer-events-none z-0">
              <div className="aurora-blob bg-[var(--theme-primary)] w-[30rem] h-[30rem] -top-32 -left-32 opacity-25"></div>
              <div
                className="aurora-blob bg-[var(--theme-primary)] w-[30rem] h-[30rem] top-32 -right-32 opacity-20"
                style={{ animationDelay: '2s' }}
              ></div>
            </div>

            {/* Slideshow Images with GPU-Composited Crossfade */}
            {slideImages.map((src, index) => {
              const nextIndex = slideImages.length > 0 ? (safeSlideIndex + 1) % slideImages.length : 0;
              const isCurrent = safeSlideIndex === index;
              const isNext = nextIndex === index && slideImages.length > 1;
              if (index > 0 && !showSecondarySlides && !isCurrent && !isNext) {
                return null;
              }
              const slideSrc = optimizeUnsplashUrl(src, index === 0 ? 960 : 800, 75);
              const slideSrcSet =
                index === 0 ? buildUnsplashSrcSet(src, [640, 1080], 75) : undefined;
              return (
                <img
                  key={index}
                  src={slideSrc}
                  srcSet={slideSrcSet}
                  sizes={slideSrcSet ? '100vw' : undefined}
                  alt={`${biz.name} visual ${index + 1}`}
                  draggable={false}
                  loading={index === 0 ? "eager" : "lazy"}
                  decoding="async"
                  fetchPriority={index === 0 ? "high" : "low"}
                  style={{
                    transform: isCurrent
                      ? 'translate3d(0, 0, 0) scale(1.01)'
                      : 'translate3d(0, 0, 0) scale(1.03)',
                    willChange: isCurrent || isNext ? 'transform, opacity' : 'auto',
                  }}
                  className={`absolute inset-0 w-full h-full object-cover transition-[opacity,transform] duration-700 ease-out [backface-visibility:hidden] select-none ${
                    isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0'
                  }`}
                />
              );
            })}
          </div>

          {/* Lightened Edge-Free Readability Scrim (Lets full-bleed photo shine brightly across frame) */}
          <div className="absolute inset-0 pointer-events-none z-[1] bg-gradient-to-t from-black/70 via-black/25 to-transparent md:bg-gradient-to-r md:from-black/65 md:via-black/20 md:to-transparent" />

          {/* Weightless Floating Left-Aligned Content Stage (No bulky frosted box) */}
          <div className="relative z-10 w-full mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-18">
            <div
              ref={heroRef}
              className="w-full max-w-xl lg:max-w-2xl py-2 sm:py-4"
            >
              {/* Slim Glass Trust Pill with Crisp Spice Rim */}
              <div
                className="inline-flex flex-wrap items-center gap-2 rounded-full px-3.5 py-1 text-xs font-medium bg-black/60 md:bg-slate-950/60 text-white/95 shadow-sm border"
                style={{
                  borderColor: 'color-mix(in srgb, var(--theme-spice) 35%, rgba(255,255,255,0.25))',
                  boxShadow: '0 0 12px color-mix(in srgb, var(--theme-spice) 12%, transparent)',
                }}
              >
                <span className="max-w-[200px] sm:max-w-xs truncate">{biz.address.split(',').slice(-2).join(',').trim()}</span>
                <span aria-hidden="true" className="text-white/50">·</span>
                <span className="tabular-nums font-semibold text-white flex items-center gap-1">
                  <AnimatedCounter end={biz.rating} decimals={1} />
                  <span style={{ color: 'var(--theme-spice)' }}>★</span>
                  <span>Rated</span>
                </span>
              </div>

              {/* Crisp Editorial Headline with Clean Letter Outline */}
              <h1 className="font-editorial headline-balance hero-headline-depth mt-4 min-h-[64px] sm:min-h-[84px] lg:min-h-[96px] text-[clamp(2.1rem,4.2vw,3.6rem)] font-semibold leading-[1.32] tracking-tight whitespace-normal break-words [overflow-wrap:anywhere]">
                <span className="hero-headline-shading">
                  {businessInfo?.heroHeadline || DEFAULT_BUSINESS_INFO.heroHeadline || biz.tagline}
                </span>
              </h1>

              {/* Clean Luminous Subheadline with Crisp Letter Outline */}
              <p className="hero-subheadline-depth mt-4 max-w-xl min-h-[48px] sm:min-h-[52px] text-sm sm:text-base leading-relaxed text-white/95 whitespace-normal break-words [overflow-wrap:anywhere]">
                {businessInfo?.heroSubheadline || DEFAULT_BUSINESS_INFO.heroSubheadline || (safeServices.length > 0
                  ? `Explore our signature collection of ${safeServices.length} tailored offerings. Select your service, choose your preferred time, and book your appointment online.`
                  : `${biz.name} delivers world-class care and personalized attention. Choose your service and reserve your visit online.`)}
              </p>

              {/* Sleek Side-by-Side Booking CTAs & Contact Meta */}
              <div className="mt-7 pt-5 border-t border-white/15">
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  {/* High-Contrast Primary Pill Button */}
                  <button
                    type="button"
                    onClick={() => dispatchBooking(safeServices[0]?.name || 'General Consultation')}
                    className="inline-flex min-h-[46px] sm:min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-[var(--theme-primary)] px-6 sm:px-7 py-2.5 sm:py-3 text-sm font-semibold text-[var(--theme-on-primary)] whitespace-nowrap shrink-0 transition-[transform,filter,box-shadow] duration-200 hover:brightness-110 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer shadow-lg hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-primary)]"
                  >
                    <span>Book Your Visit</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--theme-on-primary)]" stroke="currentColor" aria-hidden="true" />
                  </button>

                  {/* Translucent Secondary Glass Pill Button */}
                  <a
                    href="#services"
                    className="inline-flex min-h-[46px] sm:min-h-[48px] items-center justify-center gap-2 rounded-full bg-black/50 md:bg-slate-950/55 border border-white/25 px-5 sm:px-6 py-2.5 sm:py-3 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-[transform,background-color,border-color] duration-200 hover:bg-white/20 hover:border-white/40 hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span>View Services</span>
                  </a>
                </div>

                {/* Subtitle Contact & Hours Meta */}
                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/70 tabular-nums">
                  <span>{biz.address}</span>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <a
                    href={`tel:${biz.phone.replace(/\s+/g, '')}`}
                    className="font-medium text-white/90 hover:text-white transition-colors"
                  >
                    {biz.phone}
                  </a>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span>{biz.hours}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Slide Indicator & Fullscreen Trigger (Compact Glass Pill in bottom-right corner) */}
          {slideImages.length > 1 && (
            <div
              className="absolute bottom-4 right-4 sm:bottom-6 sm:right-8 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/65 md:bg-black/55 border shadow-lg"
              style={{
                borderColor: 'color-mix(in srgb, var(--theme-spice) 30%, rgba(255,255,255,0.2))',
              }}
            >
              {slideImages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setShowSecondarySlides(true);
                    setCurrentSlide(idx);
                  }}
                  aria-label={`Go to visual slide ${idx + 1}`}
                  className={`h-1.5 w-5 origin-center rounded-full transition-[transform,background-color,opacity] duration-300 cursor-pointer ${
                    safeSlideIndex === idx
                      ? 'scale-x-100 bg-[var(--theme-primary)]'
                      : 'scale-x-[0.35] bg-white/50 hover:bg-white'
                  }`}
                />
              ))}
              <button
                type="button"
                onClick={() => dispatchImageOpen(slideImages[safeSlideIndex], `${biz.name} Studio Visual`)}
                aria-label="Expand image"
                className="ml-1 text-white/70 hover:text-white transition-colors cursor-pointer"
                title="View image full size"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </section>

        {/* ── Trust Strip (Canvas Layer beneath Full-Bleed Hero) ────────────── */}
        <div className="w-full mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 min-h-[148px]">
          <FadeInSection>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4 lg:gap-5">
              {[
                {
                  value: (
                    <>
                      <AnimatedCounter end={biz.rating} decimals={1} />
                      <span className="text-base sm:text-lg font-normal ml-1">/ 5.0</span>
                    </>
                  ),
                  label: 'Client Rating',
                  detail: (
                    <>
                      <AnimatedCounter end={biz.reviewCount} decimals={0} />+ Verified Reviews
                    </>
                  ),
                },
                {
                  value: (
                    <>
                      <AnimatedCounter end={safeServices.length} decimals={0} />+
                    </>
                  ),
                  label: 'Services Offered',
                  detail: categories.length > 0 ? categories.slice(0, 3).join(' · ') : 'Curated Services',
                },
                {
                  value: biz.currency,
                  label: 'Transparent Pricing',
                  detail: 'Online booking request & confirmation',
                },
                {
                  value: biz.hours.split(',')[0] || 'Mon–Sat',
                  label: 'Operating Hours',
                  detail: biz.hours,
                },
              ].map((metric, mIdx) => (
                <div
                  key={mIdx}
                  className="group relative rounded-2xl border p-5 sm:p-6 min-h-[148px] md:backdrop-blur-md trust-card-surface motion-safe:animate-float-subtle md:motion-safe:hover:-translate-y-0.5 transition-[box-shadow,border-color] duration-200 flex flex-col justify-between"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--theme-surface) 88%, transparent)',
                    borderColor: 'color-mix(in srgb, var(--theme-spice) 20%, color-mix(in srgb, var(--theme-border) 60%, transparent))',
                    animationDelay: `${mIdx * 0.75}s`,
                  }}
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 text-[var(--theme-primary)]">
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--theme-spice)' }} />
                      {metric.label}
                    </p>
                    <div
                      className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight leading-tight min-h-[34px] sm:min-h-[38px] tabular-nums mt-1.5 flex items-baseline gap-1 motion-safe:animate-float-micro metric-headline-depth"
                      style={{ animationDelay: `${mIdx * 0.75 + 0.35}s` }}
                    >
                      <span
                        className="hero-headline-shading"
                        style={{ animationDelay: `${mIdx * 0.55}s` }}
                      >
                        {metric.value}
                      </span>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-[var(--theme-text-muted)] leading-relaxed tabular-nums">
                    {metric.detail}
                  </p>
                </div>
              ))}
            </div>
          </FadeInSection>
        </div>

        {/* ── Services Section ──────────────────────────────────────────────── */}
        <section
          id="services"
          className="scroll-mt-28 sm:scroll-mt-32 border-t border-[var(--theme-border)] py-16 lg:py-24"
        >
          <FadeInSection>
            <div className="mx-auto max-w-7xl px-6 lg:px-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <div
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold mb-2.5 shadow-xs border"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--theme-spice) 12%, var(--theme-surface-translucent))',
                      color: 'var(--theme-spice)',
                      borderColor: 'color-mix(in srgb, var(--theme-spice) 30%, transparent)',
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Curated Service Menu</span>
                  </div>
                  <h2 className="font-editorial headline-balance mt-2 text-3xl font-semibold tracking-tight text-[var(--theme-text)] sm:text-4xl">
                    Available Services &amp; Sessions
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-[var(--theme-text-muted)]">
                    Select a service below to book your appointment or inspect full details.
                  </p>
                </div>

                {categories.length > 0 && safeServices.length > 0 && (
                  <div
                    role="tablist"
                    aria-label="Filter services by category"
                    className="flex flex-wrap items-center gap-1.5 rounded-[var(--theme-radius)] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-1.5"
                  >
                    <button
                      key="all"
                      type="button"
                      role="tab"
                      aria-selected={selectedCategory === 'all'}
                      onClick={() => setSelectedCategory('all')}
                      className={`min-h-[36px] rounded-[var(--theme-radius-inner)] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-[background-color,color,box-shadow] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-primary)] flex items-center gap-1.5 ${
                        selectedCategory === 'all'
                          ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] shadow-sm'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                      }`}
                      style={selectedCategory === 'all' ? {
                        boxShadow: '0 0 0 1px color-mix(in srgb, var(--theme-spice) 30%, transparent), 0 2px 8px color-mix(in srgb, var(--theme-spice) 15%, transparent)',
                      } : undefined}
                    >
                      <span>All Services</span>
                      {selectedCategory === 'all' && (
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--theme-spice)' }} />
                      )}
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={selectedCategory === cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`min-h-[36px] rounded-[var(--theme-radius-inner)] px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-[background-color,color,box-shadow] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-primary)] flex items-center gap-1.5 ${
                          selectedCategory === cat
                            ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] shadow-sm'
                            : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                        }`}
                        style={selectedCategory === cat ? {
                          boxShadow: '0 0 0 1px color-mix(in srgb, var(--theme-spice) 30%, transparent), 0 2px 8px color-mix(in srgb, var(--theme-spice) 15%, transparent)',
                        } : undefined}
                      >
                        <span>{cat}</span>
                        {selectedCategory === cat && (
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--theme-spice)' }} />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {filteredServices.length === 0 ? (
                <div className="mt-10 flex flex-col items-center justify-center rounded-[var(--theme-radius)] border border-dashed border-[var(--theme-border)] bg-[var(--theme-surface)] py-20 text-center">
                  <ShoppingBag className="h-10 w-10 text-[var(--theme-primary)] opacity-40" stroke="currentColor" aria-hidden="true" />
                  <p className="mt-4 text-base font-semibold text-[var(--theme-text)]">Services coming soon.</p>
                  <p className="mt-1 text-sm text-[var(--theme-text-muted)]">
                    Services coming soon.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mt-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-6">
                  {filteredServices.slice(0, 8).map((service, idx) => {
                    const imgSrc = resolveServiceImage(service);
                    const serviceGallery = resolveServiceImages(service, imgSrc);
                    const imgKey = `service-${service.id || idx}`;
                    const priceStr = formatServicePrice(service, biz.currencySymbol);

                    const cardAspectClass = getCardAspectClass(
                      (service as any).imageAspectRatio ||
                        (service.id != null ? (businessInfo as any)?.cardAspectRatios?.[String(service.id)] : undefined)
                    );

                    return (
                      <article
                        key={service.id || idx}
                        onClick={() => dispatchDetails(service)}
                        onMouseMove={handleCardMouseMove}
                        onMouseLeave={handleCardMouseLeave}
                        className="group flex flex-col h-full overflow-hidden isolation-isolate rounded-[var(--theme-radius)] border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-lg hover:shadow-xl hover:border-[var(--theme-primary)] spotlight-card transition-transform duration-200 ease-out hover:z-10 relative active:scale-[0.98] cursor-pointer"
                      >
                        <div className={`relative ${cardAspectClass} w-full overflow-hidden bg-[var(--theme-surface-subtle)] border-b border-[var(--theme-border)]`}>
                          {imgSrc && !failedImages[imgKey] ? (
                            <GlassImage
                              src={imgSrc}
                              alt={service.name || 'Service photo'}
                              className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 cursor-pointer"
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
                          {serviceGallery.length > 1 && (
                            <span
                              className="pointer-events-none absolute top-2 left-2 z-10 md:backdrop-blur-md px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border border-[var(--theme-border)] bg-[var(--theme-surface-translucent)] text-[var(--theme-text)] shadow-xs"
                            >
                              1/{serviceGallery.length}
                            </span>
                          )}
                          {service.badge && (
                            <div
                              className="absolute top-2 right-2 z-10 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[10px] md:text-xs font-bold tracking-wide shadow-xs max-w-[calc(100%-3.5rem)] sm:max-w-[calc(100%-1rem)] truncate flex items-center gap-1.5 border"
                              style={{
                                backgroundColor: 'var(--theme-spice, #ea580c)',
                                color: 'var(--spice-contrast-text, var(--theme-on-spice, #ffffff))',
                                borderColor: 'var(--spice-contrast-border, rgba(255, 255, 255, 0.22))',
                                boxShadow: 'var(--spice-contrast-shadow, 0 2px 10px rgba(0, 0, 0, 0.22))',
                              }}
                            >
                              <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-current opacity-85" />
                              <span className="truncate">{service.badge}</span>
                            </div>
                          )}
                        </div>

                        <div className="relative z-10 flex flex-col flex-grow justify-between gap-2.5 p-2.5 sm:p-3.5">
                          <div>
                            <h3 className="font-editorial font-semibold text-[var(--theme-text)] line-clamp-2 break-words text-sm md:text-base leading-snug min-w-0">
                              {service.name}
                            </h3>
                          </div>

                          <div className="mt-auto pt-2.5 border-t border-[var(--theme-border)] flex flex-col gap-2 w-full">
                            {(() => {
                              const isCustom = !priceStr || isCustomPricedService(service);
                              const displayPrice = priceStr || 'Custom Quote';
                              return (
                                <div className="flex items-center min-w-0">
                                  <span
                                    className={
                                      isCustom
                                        ? 'inline-flex items-center min-h-[30px] px-2.5 py-1 rounded-lg border bg-[var(--theme-surface-subtle)] text-xs font-medium text-[var(--theme-text-muted)] tracking-tight tabular-nums max-w-full truncate'
                                        : 'inline-flex items-center min-h-[30px] px-2.5 py-1 rounded-lg border bg-[var(--theme-surface-subtle)] text-sm md:text-base font-semibold font-mono text-[var(--theme-text)] tracking-tight tabular-nums max-w-full truncate'
                                    }
                                    style={{ borderColor: 'var(--theme-spice, #ea580c)' }}
                                  >
                                    <span className="truncate">{displayPrice}</span>
                                  </span>
                                </div>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                dispatchBooking(service.name || '');
                              }}
                              className="w-full inline-flex min-h-[36px] md:min-h-[40px] items-center justify-center gap-1.5 md:gap-2 rounded-[var(--theme-radius)] bg-[var(--theme-primary)] px-3 py-2 text-xs font-semibold text-[var(--theme-on-primary)] whitespace-nowrap transition-colors duration-150 hover:bg-[var(--theme-primary-hover)] active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-primary)]"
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

                  <div className="w-full flex justify-center mt-8 pb-4">
                    <Link
                      to="/services"
                      className="px-8 py-3 rounded-2xl border text-[var(--theme-text)] font-bold tracking-wide hover:brightness-110 active:scale-95 transition-[transform,filter,border-color,background-color] md:backdrop-blur-md cursor-pointer"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--theme-primary) 10%, transparent)',
                        borderColor: 'color-mix(in srgb, var(--theme-primary) 50%, transparent)'
                      }}
                    >
                      VIEW ALL SERVICES
                    </Link>
                  </div>
                </>
              )}
            </div>
          </FadeInSection>
        </section>

        {/* ── Marquee Ticker ───────────────────────────────────────────────── */}
        {safeServices.length > 0 && (
          <div className="border-y border-[var(--theme-border)] bg-[var(--theme-surface)] py-3 overflow-hidden">
            <div className="animate-marquee whitespace-nowrap" aria-hidden="true">
              <div className="flex items-center shrink-0">
                {(Array.isArray(safeServices) ? safeServices : []).map((s, i) => (
                  <span key={`m1-${s?.id || i}`} className="mx-6 text-xs font-medium text-[var(--theme-text-muted)]">
                    {s?.name || 'Service'}
                    <span className="mx-3 text-[var(--theme-primary)] opacity-50">·</span>
                    {formatServicePrice(s, biz.currencySymbol)}
                  </span>
                ))}
              </div>
              <div className="flex items-center shrink-0" aria-hidden="true">
                {(Array.isArray(safeServices) ? safeServices : []).map((s, i) => (
                  <span key={`m2-${s?.id || i}`} className="mx-6 text-xs font-medium text-[var(--theme-text-muted)]">
                    {s?.name || 'Service'}
                    <span className="mx-3 text-[var(--theme-primary)] opacity-50">·</span>
                    {formatServicePrice(s, biz.currencySymbol)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── About Section ─────────────────────────────────────────────────── */}
        <section
          id="about"
          className="scroll-mt-28 sm:scroll-mt-32 border-t border-[var(--theme-border)] bg-[var(--theme-surface)] py-16 lg:py-24"
        >
          <FadeInSection>
            <div className="mx-auto max-w-7xl px-6 lg:px-8">
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
                <div className="lg:col-span-5">
                  <div
                    className="relative overflow-hidden rounded-3xl border bg-[var(--theme-surface-subtle)] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.48)] motion-safe:animate-float-gentle motion-safe:hover:-translate-y-1 transition-[box-shadow,border-color] duration-300 group"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--theme-border) 45%, transparent)',
                      boxShadow: '0 24px 60px -15px rgba(0,0,0,0.48), 0 0 0 1px color-mix(in srgb, var(--theme-spice) 12%, transparent)',
                    }}
                  >
                    {!isBusinessInfoLoaded && !biz.imageSlots?.about?.trim() ? (
                      <div
                        data-slot-id="about"
                        aria-label={`${biz.name} studio`}
                        className="aspect-[3/4] w-full bg-[var(--theme-surface-subtle)]"
                      />
                    ) : (
                      <EditableImage
                        slot="about"
                        src={biz.imageSlots?.about}
                        alt={`${biz.name} studio`}
                        className="aspect-[3/4] w-full object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.02]"
                      />
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <p className="text-xs font-medium text-[var(--theme-text-muted)]">About the Practice</p>
                  <h2 className="font-editorial headline-balance mt-3 text-3xl font-semibold tracking-tight text-[var(--theme-text)] sm:text-4xl whitespace-normal break-words [overflow-wrap:anywhere]">
                    {biz.name}
                  </h2>
                  <p className="mt-5 text-base leading-relaxed text-[var(--theme-text-muted)]">
                    {businessInfo?.aboutDescription || DEFAULT_BUSINESS_INFO.aboutDescription || `${biz.tagline} We combine years of specialized craft with dedicated personal attention to deliver an unhurried, exceptional client experience.`}
                  </p>
                  <div className="mt-8 divide-y divide-[var(--theme-border)] border-y border-[var(--theme-border)]">
                    {[
                      (
                        <>
                          <AnimatedCounter end={biz.reviewCount} decimals={0} />+ verified client sessions
                        </>
                      ),
                      `Transparent rates in ${biz.currency}`,
                      `${safeServices.length > 0 ? safeServices.length + ' services' : 'Multiple services'} available for direct online reservation`,
                    ].map((point, idx) => (
                      <div key={idx} className="flex items-baseline gap-4 py-3.5 text-sm text-[var(--theme-text)]">
                        <span className="text-xs font-semibold text-[var(--theme-primary)] tabular-nums shrink-0">
                          0{idx + 1}.
                        </span>
                        <span className="font-medium">{point}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => dispatchBooking(safeServices[0]?.name || 'General Consultation')}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[var(--theme-radius)] bg-[var(--theme-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--theme-on-primary)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[var(--theme-primary-hover)] active:scale-[0.99] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-primary)]"
                    >
                      <Calendar className="h-4 w-4 shrink-0 text-[var(--theme-on-primary)]" stroke="currentColor" aria-hidden="true" />
                      <span>Book an Appointment</span>
                    </button>

                    <a
                      href={`tel:${biz.phone.replace(/\s+/g, '')}`}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[var(--theme-radius)] border border-[var(--theme-border-strong)] px-5 py-2.5 text-sm font-semibold text-[var(--theme-text)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[var(--theme-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-primary)]"
                    >
                      <Phone className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" stroke="currentColor" aria-hidden="true" />
                      <span className="tabular-nums">Call {biz.phone}</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </FadeInSection>
        </section>

        {/* ── Contact / Direct Booking Banner ─────────────────────────────── */}
        <section
          id="contact"
          className="scroll-mt-28 sm:scroll-mt-32 bg-[var(--theme-primary)] text-[var(--theme-on-primary)] py-16 lg:py-20 tracking-[0.01em]"
        >
          <FadeInSection>
            <div className="mx-auto max-w-7xl px-6 lg:px-8">
              <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <p className="text-xs font-medium text-[var(--theme-on-primary)] opacity-80">Reserve Your Visit</p>
                  <h2 className="font-editorial headline-balance mt-2 text-3xl font-semibold text-[var(--theme-on-primary)] sm:text-4xl">
                    {businessInfo?.ctaHeadline || DEFAULT_BUSINESS_INFO.ctaHeadline || 'Ready to Schedule Your Appointment?'}
                  </h2>
                  <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--theme-on-primary-muted)]">
                    Book online in moments or reach out directly for tailored consultations, event bookings, and specialist inquiries.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => dispatchBooking(safeServices[0]?.name || 'General Consultation')}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[var(--theme-radius)] bg-[var(--theme-on-primary)] px-6 py-3 text-sm font-semibold text-[var(--theme-primary)] whitespace-nowrap shrink-0 hover:brightness-110 active:scale-95 transition-[transform,filter] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-on-primary)]"
                    >
                      <Calendar className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" stroke="currentColor" aria-hidden="true" />
                      <span>Book Appointment Now</span>
                    </button>

                    <a
                      href={biz.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[var(--theme-radius)] border border-[var(--theme-on-primary-border)] px-6 py-3 text-sm font-semibold text-[var(--theme-on-primary)] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[var(--theme-on-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--theme-primary)]"
                    >
                      <MapPin className="h-4 w-4 shrink-0 text-[var(--theme-on-primary)]" stroke="currentColor" aria-hidden="true" />
                      <span>Get Directions</span>
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="divide-y divide-[var(--theme-on-primary-border)] rounded-[var(--theme-radius)] border border-[var(--theme-on-primary-border)] p-6 sm:p-8">
                    <div className="pb-5">
                      <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--theme-on-primary)]">
                        <MapPin className="h-4 w-4 shrink-0 text-[var(--theme-on-primary)]" stroke="currentColor" aria-hidden="true" />
                        <span>Location</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--theme-on-primary)]">
                        {biz.address}
                      </p>
                    </div>

                    <div className="py-5">
                      <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--theme-on-primary)]">
                        <Phone className="h-4 w-4 shrink-0 text-[var(--theme-on-primary)]" stroke="currentColor" aria-hidden="true" />
                        <span>Direct Contact</span>
                      </div>
                      <p className="mt-2 text-sm tabular-nums">
                        <a
                          href={`tel:${biz.phone.replace(/\s+/g, '')}`}
                          className="font-medium text-[var(--theme-on-primary)] hover:underline transition-colors"
                        >
                          {biz.phone}
                        </a>
                      </p>
                    </div>

                    <div className="pt-5">
                      <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--theme-on-primary)]">
                        <Clock className="h-4 w-4 shrink-0 text-[var(--theme-on-primary)]" stroke="currentColor" aria-hidden="true" />
                        <span>Operating Hours</span>
                      </div>
                      <p className="mt-2 text-sm text-[var(--theme-on-primary)] tabular-nums">
                        {biz.hours}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </FadeInSection>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────────────────────── */}
      <footer className="border-t border-[var(--theme-border)] bg-[var(--theme-surface)] py-10 pb-24 mt-auto print:hidden">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-8">
          <div className="min-w-0 max-w-full">
            <a href="#top" className="font-editorial text-lg sm:text-xl font-semibold text-[var(--theme-text)] whitespace-normal break-words [overflow-wrap:anywhere] block">
              {biz.name}
            </a>
            <p className="mt-1 text-xs text-[var(--theme-text-muted)] tabular-nums whitespace-normal break-words [overflow-wrap:anywhere]">
              {biz.address} · {biz.phone}
            </p>
          </div>

          <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-6 text-xs font-medium text-[var(--theme-text-muted)]">
            {[
              { label: 'Services', href: '#services' },
              { label: 'About', href: '#about' },
              { label: 'Contact', href: '#contact' },
            ].map((link) => (
              <a key={link.href} href={link.href} className="whitespace-nowrap transition-colors hover:text-[var(--theme-text)]">
                {link.label}
              </a>
            ))}
          </nav>

          <p className="text-xs text-[var(--theme-text-muted)] tabular-nums whitespace-normal break-words [overflow-wrap:anywhere]">
            &copy; {new Date().getFullYear()} {biz.name}. All rights reserved.
          </p>
        </div>

        <div className="w-full shrink-0 relative z-10 flex justify-center pt-8 mt-6 border-t border-[var(--theme-border)]">
          <a 
            href="https://huzada.com" 
            target="_blank" 
            rel="noopener noreferrer"
            aria-label="Powered by Huzada Tech"
            className="group relative isolation-isolate flex items-center gap-1.5 md:gap-2 text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors duration-300 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-text)] rounded-sm before:absolute before:inset-[-12px] before:content-['']"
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

    {/* NEW FLOATING CALL BUTTON - TAILWIND SPECIFICITY OVERRIDE */}
    {businessInfo?.phone && (
      <a
        href={`tel:${(businessInfo?.phone || '').toString().replace(/[^0-9+]/g, '')}`}
        className="!fixed !bottom-8 !right-6 md:!bottom-10 md:!right-8 !left-auto !m-0 !z-40 flex items-center justify-center w-14 h-14 bg-[var(--theme-primary)] text-[var(--theme-on-primary)] rounded-full shadow-[0_8px_30px_rgb(0,0,0,0.3)] hover:brightness-110 active:scale-95 transition-[transform,filter] duration-300 btn-radar isolate touch-manipulation cursor-pointer"
        aria-label="Call Us"
      >
        <Phone className="w-6 h-6 text-[var(--theme-on-primary)]" />
      </a>
    )}
  </>
  );
}
