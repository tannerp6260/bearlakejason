// Match only the production aliases. Branch and deployment previews stay independent.
const aliases = new Set(['www.bearlakejason.com', 'bearlakejason.pages.dev']);

export function onRequest({ request, next }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();

  const url = new URL(request.url);
  const upgrade = url.hostname === 'bearlakejason.com' && url.protocol === 'http:';
  if (!upgrade && !aliases.has(url.hostname)) return next();

  // Keep the raw query intact, including click IDs, without reserializing searchParams.
  return Response.redirect(`https://bearlakejason.com${url.pathname}${url.search}`, 301);
}
