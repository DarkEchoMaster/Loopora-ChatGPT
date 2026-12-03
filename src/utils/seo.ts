import { useEffect } from 'react';

export interface SeoConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  robots?: string;
  jsonLd?: Record<string, unknown>;
}

const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const upsertCanonical = (href: string) => {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
};

const upsertJsonLd = (payload: Record<string, unknown>) => {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector('#loopora-jsonld') as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.id = 'loopora-jsonld';
    el.type = 'application/ld+json';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(payload);
};

export function useSeoMetadata(config: SeoConfig): void {
  const serializedJsonLd = config.jsonLd ? JSON.stringify(config.jsonLd) : '';

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const origin = window.location.origin;
    const path = config.canonicalPath || window.location.pathname || '/';
    const canonicalUrl = `${origin}${path.startsWith('/') ? path : `/${path}`}`;
    const ogImageUrl = `${origin}/og-banner.jpg`;

    document.title = config.title;
    upsertMeta('name', 'description', config.description);
    upsertMeta(
      'name',
      'robots',
      config.robots || 'index, follow, max-image-preview:large, max-snippet:-1'
    );
    upsertCanonical(canonicalUrl);

    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', 'Loopora');
    upsertMeta('property', 'og:title', config.title);
    upsertMeta('property', 'og:description', config.description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImageUrl);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', config.title);
    upsertMeta('name', 'twitter:description', config.description);
    upsertMeta('name', 'twitter:image', ogImageUrl);

    const baseJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: 'Loopora',
          applicationCategory: 'SocialNetworkingApplication',
          operatingSystem: 'All',
          url: `${origin}/`,
          image: ogImageUrl,
          description: config.description,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD'
          }
        },
        {
          '@type': 'WebSite',
          name: 'Loopora',
          url: `${origin}/`,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${origin}/explore?q={search_term_string}`,
            'query-input': 'required name=search_term_string'
          }
        }
      ]
    };

    upsertJsonLd(serializedJsonLd ? JSON.parse(serializedJsonLd) : baseJsonLd);
  }, [config.title, config.description, config.canonicalPath, config.robots, serializedJsonLd]);
}
