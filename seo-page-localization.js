(() => {
  'use strict';

  // Keep search-engine HTML in Russian, matching the site's existing localization behavior.
  const isSearchBot = /Googlebot|Google-InspectionTool|Bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|crawler|spider/i
    .test(navigator.userAgent || '');
  if (isSearchBot) return;

  const routes = new Set([
    '/sozdanie-saita-dlya-kafe/',
    '/sozdanie-saita-dlya-magazina/',
    '/sozdanie-saita-dlya-studii/',
    '/sozdanie-saitov-pod-klyuch/',
    '/obsluzhivanie-saitov/',
    '/faq/'
  ]);
  let pathname = window.location.pathname.replace(/index\.html$/i, '');
  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  if (!pathname.endsWith('/')) pathname += '/';
  if (!routes.has(pathname)) return;

  const COUNTRY_LANGUAGE = Object.freeze({
    RU: 'ru',
    ES: 'es', MX: 'es', AR: 'es', BO: 'es', CL: 'es', CO: 'es', CR: 'es', CU: 'es',
    DO: 'es', EC: 'es', SV: 'es', GT: 'es', HN: 'es', NI: 'es', PA: 'es', PY: 'es',
    PE: 'es', PR: 'es', UY: 'es', VE: 'es', GQ: 'es',
    DE: 'de', AT: 'de', CH: 'de', LI: 'de',
    CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh'
  });

  function normalizeLanguage(value) {
    const normalized = String(value || '').toLowerCase();
    if (normalized === 'ru' || normalized.startsWith('ru-')) return 'ru';
    if (normalized === 'es' || normalized.startsWith('es-')) return 'es';
    if (normalized === 'de' || normalized.startsWith('de-')) return 'de';
    if (normalized === 'zh' || normalized.startsWith('zh-')) return 'zh';
    if (normalized === 'en' || normalized.startsWith('en-')) return 'en';
    return null;
  }

  function browserRegion() {
    const match = String(navigator.language || '').match(/(?:^|-)([A-Z]{2})(?:-|$)/i);
    return match ? match[1].toUpperCase() : '';
  }

  function fallbackLanguage() {
    return normalizeLanguage(navigator.language) || 'en';
  }

  function languageForCountry(country) {
    return country ? (COUNTRY_LANGUAGE[country] || 'en') : fallbackLanguage();
  }

  function withTimeout(url, milliseconds) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), milliseconds);
    return fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    }).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    }).finally(() => window.clearTimeout(timer));
  }

  function updateMeta(meta, language) {
    const htmlLanguage = language === 'zh' ? 'zh-Hans' : language;
    document.documentElement.lang = htmlLanguage;
    document.documentElement.dataset.siteLanguage = language;
    if (meta.title) document.title = meta.title;
    const selectors = {
      description: 'meta[name="description"]',
      'og:title': 'meta[property="og:title"]',
      'og:description': 'meta[property="og:description"]',
      'twitter:title': 'meta[name="twitter:title"]',
      'twitter:description': 'meta[name="twitter:description"]'
    };
    for (const [key, selector] of Object.entries(selectors)) {
      const element = document.querySelector(selector);
      if (element && meta[key]) element.setAttribute('content', meta[key]);
    }
  }

  function applyLanguage(page, language, originalTextNodes, originalMeta) {
    if (language === 'ru') {
      for (const { node, value } of originalTextNodes) node.nodeValue = value;
      document.documentElement.lang = 'ru';
      document.documentElement.dataset.siteLanguage = 'ru';
      document.title = originalMeta.title;
      const selectors = {
        description: 'meta[name="description"]',
        'og:title': 'meta[property="og:title"]',
        'og:description': 'meta[property="og:description"]',
        'twitter:title': 'meta[name="twitter:title"]',
        'twitter:description': 'meta[name="twitter:description"]'
      };
      for (const [key, selector] of Object.entries(selectors)) {
        const element = document.querySelector(selector);
        if (element) element.setAttribute('content', originalMeta[key]);
      }
      return;
    }
    const dictionary = page.texts && page.texts[language];
    const meta = page.meta && page.meta[language];
    if (!dictionary || !meta) return;
    for (const { node, value } of originalTextNodes) {
      const leading = (value.match(/^\s*/) || [''])[0];
      const trailing = (value.match(/\s*$/) || [''])[0];
      const key = value.trim().replace(/\s+/g, ' ');
      const translated = dictionary[key];
      if (translated) node.nodeValue = `${leading}${translated}${trailing}`;
    }
    updateMeta(meta, language);
  }

  async function initialize() {
    try {
      const response = await fetch('/seo-page-translations.json', { cache: 'no-cache' });
      if (!response.ok) return;
      const translations = await response.json();
      const page = translations[pathname];
      if (!page) return;

      const originalTextNodes = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const parent = node.parentElement;
        if (!parent || parent.closest('script,style,svg,noscript')) continue;
        originalTextNodes.push({ node, value: node.nodeValue });
      }

      const originalMeta = {
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
        'og:title': document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '',
        'og:description': document.querySelector('meta[property="og:description"]')?.getAttribute('content') || '',
        'twitter:title': document.querySelector('meta[name="twitter:title"]')?.getAttribute('content') || '',
        'twitter:description': document.querySelector('meta[name="twitter:description"]')?.getAttribute('content') || ''
      };
      const requested = normalizeLanguage(new URLSearchParams(window.location.search).get('lang'));
      const initialCountry = browserRegion();
      const initialLanguage = requested || languageForCountry(initialCountry);
      applyLanguage(page, initialLanguage, originalTextNodes, originalMeta);
      if (requested) return;

      try {
        const location = await withTimeout('https://api.country.is/', 1800);
        const country = String(location && location.country || '').toUpperCase();
        if (country) applyLanguage(page, languageForCountry(country), originalTextNodes, originalMeta);
      } catch (_) {
        // Keep the language selected from the browser region or browser language.
      }
    } catch (_) {
      // Keep the published Russian page usable if translations cannot be loaded.
    }
  }

  initialize();
})();
