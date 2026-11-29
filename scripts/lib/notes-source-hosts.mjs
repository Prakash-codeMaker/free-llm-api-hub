export function notesSourceHostWarnings(providers) {
  const warnings = [];
  const urlPattern = /https?:\/\/[^\s)\]}>,"']+/gi;
  const addSource = (hosts, value) => {
    if (typeof value !== 'string') return;
    try {
      const url = new URL(value);
      if (url.protocol === 'http:' || url.protocol === 'https:') hosts.add(url.hostname.toLowerCase());
    } catch {
      // Existing validator rules handle invalid structured URLs.
    }
  };
  const isCovered = (host, sources) => [...sources].some(
    (source) => host === source || host.endsWith('.' + source),
  );

  for (const provider of providers ?? []) {
    if (typeof provider.notes !== 'string' || !provider.notes) continue;
    const sources = new Set();
    for (const field of ['docs_url', 'models_url']) addSource(sources, provider[field]);
    addSource(sources, provider.data_policy?.source);
    addSource(sources, provider.free_limits?.source);
    for (const fieldCheck of Object.values(provider.field_checks ?? {})) {
      for (const source of fieldCheck?.sources ?? []) addSource(sources, source);
    }

    const seen = new Set();
    for (const match of provider.notes.matchAll(urlPattern)) {
      const raw = match[0].replace(/[.,;:!?]+$/, '');
      try {
        const url = new URL(raw);
        if (!['http:', 'https:'].includes(url.protocol)) continue;
        const normalized = url.toString();
        const host = url.hostname.toLowerCase();
        if (!isCovered(host, sources) && !seen.has(normalized)) {
          seen.add(normalized);
          warnings.push({
            slug: provider.slug || provider.name || '(unknown)',
            url: normalized,
            host,
            sources: [...sources].sort(),
          });
        }
      } catch {
        // Ignore malformed prose URLs in this advisory check.
      }
    }
  }
  return warnings.sort((a, b) => a.slug.localeCompare(b.slug) || a.url.localeCompare(b.url));
}

