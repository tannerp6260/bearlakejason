const storageKey = 'bearlakejason_attribution_v2';
const keys = [
  'gclid', 'gbraid', 'wbraid',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
] as const;

type Tags = Partial<Record<(typeof keys)[number], string>>;
type Visit = {
  landing_page: string;
  referrer: string;
  first?: Tags;
  latest?: Tags;
};

// Never copy arbitrary parameters, nested URLs or the referrer's path.
function cleanTags(read: (key: keyof Tags) => unknown): Tags | undefined {
  const tags: Tags = {};
  for (const key of keys) {
    const raw = read(key);
    if (typeof raw !== 'string') continue;
    const value = raw.trim();
    const allowed = key.startsWith('utm_')
      ? /^[\p{L}\p{N} ._~+()&|'’-]{1,200}$/u
      : /^[a-zA-Z0-9._~+=/-]{1,512}$/;
    if (allowed.test(value)) tags[key] = value;
  }
  return Object.keys(tags).length ? tags : undefined;
}

function externalOrigin(referrer: string, origin: string): string {
  if (!referrer) return '';
  try {
    const url = new URL(referrer);
    if (['https:', 'http:'].includes(url.protocol) && url.origin !== origin) return url.origin;
  } catch {
    // Missing or malformed referrers are treated as direct visits.
  }
  return '';
}

function loadVisit(browser: Pick<Window, 'sessionStorage'>, origin: string): Visit | undefined {
  try {
    const value = browser.sessionStorage.getItem(storageKey);
    if (!value) return;
    const saved = JSON.parse(value);
    const landing = new URL(saved.landing_page);
    if (landing.origin !== origin) return;
    return {
      landing_page: origin + landing.pathname,
      referrer: externalOrigin(saved.referrer, origin),
      first: cleanTags(key => saved.first?.[key]),
      latest: cleanTags(key => saved.latest?.[key]),
    };
  } catch {
    // Storage can be denied or contain an invalid record.
    return;
  }
}

export function attributionFields(
  page: URL,
  referrer: string,
  browser: Pick<Window, 'sessionStorage'>,
  restored = false,
): Record<string, string> {
  const saved = loadVisit(browser, page.origin);
  const visit: Visit = saved ?? {
    landing_page: page.origin + page.pathname,
    referrer: externalOrigin(referrer, page.origin),
  };

  // Replace the whole tagged visit. A partial new campaign must not inherit old click IDs.
  const tags = restored && saved ? undefined : cleanTags(key => page.searchParams.get(key));
  if (tags) {
    visit.first ??= tags;
    visit.latest = tags;
  }
  if (!saved || tags) {
    try {
      browser.sessionStorage.setItem(storageKey, JSON.stringify(visit));
    } catch {
      // Quota and permission errors must not block attribution on this page or form submission.
    }
  }

  const fields: Record<string, string> = {
    landing_page: visit.landing_page,
    referrer: visit.referrer,
    page_path: page.pathname,
  };
  for (const key of keys) {
    fields[key] = visit.latest?.[key] ?? '';
    fields[`first_${key}`] = visit.first?.[key] ?? '';
  }
  return fields;
}
