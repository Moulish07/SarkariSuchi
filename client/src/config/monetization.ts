export type AdSlotId = 'home-mid-feed' | 'jobs-listing-bottom' | 'job-detail-rail';

export interface PublicAdsConfig {
  enabled: boolean;
  clientId: string;
  previewSlots: boolean;
  slots: Partial<Record<AdSlotId, string>>;
}

export interface SponsoredPlacement {
  id: string;
  /** Target slot where this card may render. */
  slotId: AdSlotId;
  /** Optional category slug (e.g. 'banking', 'upsc', 'railway') for contextual matching. */
  categorySlug?: string;
  /** Optional state name (e.g. 'West Bengal', 'Uttar Pradesh') for regional matching. */
  state?: string;
  /** Honest disclosure badge shown to readers. */
  badge: 'Sponsored' | 'Affiliate Partner';
  title: string;
  description: string;
  ctaLabel: string;
  /** Must be a verified https:// destination URL (e.g. your approved affiliate or sponsor URL). */
  url: string;
  partnerName: string;
}

/**
 * Curated direct-sponsor & affiliate preparation-resource cards.
 *
 * Intentionally empty until you add your own approved partner/affiliate URLs
 * (e.g., Testbook, Adda247, Oliveboard, Amazon Associates India exam books,
 * or direct regional coaching banners). Never add unverified or misleading links.
 *
 * Example entry:
 * {
 *   id: 'banking-mock-tests',
 *   slotId: 'job-detail-rail',
 *   categorySlug: 'banking',
 *   badge: 'Affiliate Partner',
 *   title: 'Banking Prelims & Mains Mock Tests',
 *   description: 'Full-length bilingual practice tests aligned with IBPS, SBI, and NABARD exam patterns.',
 *   ctaLabel: 'Explore Test Series',
 *   url: 'https://example-partner.com/your-approved-affiliate-link',
 *   partnerName: 'Partner Name',
 * }
 */
export const SPONSORED_PLACEMENTS: SponsoredPlacement[] = [];

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const BUILD_FALLBACK_CONFIG: PublicAdsConfig = {
  enabled:
    import.meta.env.VITE_ADS_ENABLED === 'true' &&
    /^ca-pub-\d{10,20}$/.test((import.meta.env.VITE_ADSENSE_CLIENT_ID || '').trim()),
  clientId: (import.meta.env.VITE_ADSENSE_CLIENT_ID || '').trim(),
  previewSlots: import.meta.env.VITE_AD_PREVIEW_SLOTS === 'true',
  slots: {
    'home-mid-feed': (import.meta.env.VITE_ADSENSE_SLOT_HOME || '').trim(),
    'jobs-listing-bottom': (import.meta.env.VITE_ADSENSE_SLOT_LISTING || '').trim(),
    'job-detail-rail': (import.meta.env.VITE_ADSENSE_SLOT_DETAIL || '').trim(),
  },
};

let configPromise: Promise<PublicAdsConfig> | null = null;
let adsenseScriptPromise: Promise<void> | null = null;

/**
 * Fetches public monetization settings from /api/config/public once per session,
 * so Render runtime env vars stay in sync with Helmet CSP and /ads.txt without a rebuild.
 */
export function getPublicAdsConfig(): Promise<PublicAdsConfig> {
  if (configPromise) return configPromise;

  configPromise = fetch(`${API_BASE}/config/public`, { credentials: 'omit' })
    .then(async (res) => {
      if (!res.ok) return BUILD_FALLBACK_CONFIG;
      const json = (await res.json()) as { ads?: Partial<PublicAdsConfig> };
      const ads = json.ads;
      if (!ads) return BUILD_FALLBACK_CONFIG;
      return {
        enabled: Boolean(ads.enabled) || BUILD_FALLBACK_CONFIG.enabled,
        clientId: ads.clientId || BUILD_FALLBACK_CONFIG.clientId,
        previewSlots: Boolean(ads.previewSlots) || BUILD_FALLBACK_CONFIG.previewSlots,
        slots: {
          'home-mid-feed': ads.slots?.['home-mid-feed'] || BUILD_FALLBACK_CONFIG.slots['home-mid-feed'],
          'jobs-listing-bottom':
            ads.slots?.['jobs-listing-bottom'] || BUILD_FALLBACK_CONFIG.slots['jobs-listing-bottom'],
          'job-detail-rail':
            ads.slots?.['job-detail-rail'] || BUILD_FALLBACK_CONFIG.slots['job-detail-rail'],
        },
      };
    })
    .catch(() => BUILD_FALLBACK_CONFIG);

  return configPromise;
}

/** Ensures Google AdSense loader script is injected at most once. */
export function ensureAdsenseScript(clientId: string): Promise<void> {
  if (adsenseScriptPromise) return adsenseScriptPromise;
  if (!/^ca-pub-\d{10,20}$/.test(clientId)) {
    return Promise.resolve();
  }

  adsenseScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-sarkarisuchi-adsense="true"]'
    );
    if (existing) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.dataset.sarkarisuchiAdsense = 'true';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });

  return adsenseScriptPromise;
}

/**
 * Selects the most specific matching sponsor/affiliate placement for a slot.
 * Specificity: category+state > state > category > generic slot placement.
 */
export function findSponsoredPlacement(
  slotId: AdSlotId,
  categorySlug?: string,
  state?: string
): SponsoredPlacement | null {
  const candidates = SPONSORED_PLACEMENTS.filter((item) => {
    if (item.slotId !== slotId) return false;
    if (!item.url.startsWith('https://')) return false;
    if (item.categorySlug && item.categorySlug !== categorySlug) return false;
    if (item.state && item.state !== state) return false;
    return true;
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const score = (x: SponsoredPlacement) => (x.categorySlug ? 1 : 0) + (x.state ? 2 : 0);
    return score(b) - score(a);
  });

  return candidates[0];
}
