import { ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  type AdSlotId,
  type PublicAdsConfig,
  ensureAdsenseScript,
  findSponsoredPlacement,
  getPublicAdsConfig,
} from '@/config/monetization';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSlotProps {
  slotId: AdSlotId;
  categorySlug?: string;
  state?: string;
  label?: string;
}

/**
 * Policy-safe monetization container supporting three modes in priority order:
 * 1. Curated Sponsored / Affiliate Partner card (from SPONSORED_PLACEMENTS).
 * 2. Live Google AdSense display unit (when ADSENSE_ENABLED=true + valid client/unit IDs).
 * 3. Layout preview box (ONLY when AD_PREVIEW_SLOTS=true).
 *
 * When unconfigured in production, renders null so readers and AdSense reviewers
 * never see empty wireframe boxes.
 */
export function AdSlot({
  slotId,
  categorySlug,
  state,
  label = 'Advertisement',
}: AdSlotProps) {
  const [config, setConfig] = useState<PublicAdsConfig | null>(null);
  const pushedRef = useRef(false);

  const sponsor = findSponsoredPlacement(slotId, categorySlug, state);

  useEffect(() => {
    if (sponsor) return;
    let active = true;
    getPublicAdsConfig().then((cfg) => {
      if (active) setConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, [sponsor]);

  const unitId = config?.slots[slotId] || '';
  const shouldLoadAdsense = Boolean(!sponsor && config?.enabled && config.clientId && unitId);

  useEffect(() => {
    if (!shouldLoadAdsense || !config?.clientId || pushedRef.current) return;
    let active = true;

    ensureAdsenseScript(config.clientId).then(() => {
      if (!active || pushedRef.current) return;
      try {
        pushedRef.current = true;
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // Ignore ad-blocker or duplicate-slot exceptions silently
      }
    });

    return () => {
      active = false;
    };
  }, [shouldLoadAdsense, config?.clientId]);

  // 1. Direct Sponsor or Affiliate Partner card (always clearly labelled & editorial)
  if (sponsor) {
    return (
      <aside
        aria-label={`${sponsor.badge} preparation resource`}
        data-ad-slot={slotId}
        data-placement-type="sponsored"
        className="my-6 rounded border border-line bg-surface p-4 shadow-subtle"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-sm border border-[#EED3AC] bg-saffron-tint px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6E450A]">
            {sponsor.badge}
          </span>
          <span className="truncate text-[11px] text-ink-secondary">{sponsor.partnerName}</span>
        </div>

        <h3 className="mt-2.5 font-editorial text-lg font-bold leading-snug text-navy">
          {sponsor.title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          {sponsor.description}
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <a
            href={sponsor.url}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded border border-navy px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
          >
            {sponsor.ctaLabel}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <span className="text-[10px] text-ink-secondary">
            External partner link — not an official portal
          </span>
        </div>
      </aside>
    );
  }

  // 2. Live Google AdSense unit
  if (shouldLoadAdsense && config) {
    return (
      <aside
        aria-label={label}
        data-ad-slot={slotId}
        data-placement-type="adsense"
        className="my-8 rounded border border-line bg-surface px-3 py-3 text-center"
      >
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-secondary">
          {label}
        </p>
        <ins
          className="adsbygoogle block"
          style={{ display: 'block' }}
          data-ad-client={config.clientId}
          data-ad-slot={unitId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </aside>
    );
  }

  // 3. Opt-in layout preview placeholder (local / staging only)
  if (config?.previewSlots) {
    return (
      <aside
        aria-label="Advertisement slot preview"
        data-ad-slot={slotId}
        data-placement-type="preview"
        className="my-8 rounded border border-dashed border-line-strong bg-surface/60 px-4 py-5 text-center"
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-secondary">
          Ad Slot Preview
        </p>
        <p className="mt-1 text-xs text-ink-secondary">
          <code>{slotId}</code>
          {categorySlug ? ` · category: ${categorySlug}` : ''}
          {state ? ` · state: ${state}` : ''}
        </p>
      </aside>
    );
  }

  return null;
}
