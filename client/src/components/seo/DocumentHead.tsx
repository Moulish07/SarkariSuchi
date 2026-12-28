import { useEffect } from 'react';

interface DocumentHeadProps {
  title: string;
  description?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | null;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

export function DocumentHead({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  jsonLd,
}: DocumentHeadProps) {
  useEffect(() => {
    document.title = title;
    setMetaTag('property', 'og:title', title);
    setMetaTag('property', 'og:type', ogType);
    setMetaTag('property', 'og:site_name', 'SarkariSuchi');

    if (description) {
      setMetaTag('name', 'description', description);
      setMetaTag('property', 'og:description', description);
    }

    if (canonicalPath) {
      const siteUrl = import.meta.env.VITE_SITE_URL || window.location.origin;
      const href = `${siteUrl}${canonicalPath}`;
      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = href;
      setMetaTag('property', 'og:url', href);
    }

    const scriptId = 'sarkarisuchi-jsonld';
    const existing = document.getElementById(scriptId);
    if (existing) {
      existing.remove();
    }

    if (jsonLd) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      const cleanup = document.getElementById(scriptId);
      if (cleanup) cleanup.remove();
    };
  }, [title, description, canonicalPath, ogType, jsonLd]);

  return null;
}
