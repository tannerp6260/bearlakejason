# Deploying BearLakeJason.com

Cloudflare Pages publishes the website at https://bearlakejason.com. Keep the repository root, production branch `main`, build command `npm run build` and output directory `dist`. Use Node 24 and install with `npm ci` for local checks. Leave the Cloudflare-provided build variables intact.

## Before merging

1. Run `npm run verify` to check types, run unit tests and build both a preview and a production simulation. These builds use dummy values and clean up their own output.
2. Run `npx playwright install chromium` once, then `npm run test:browser`. An existing compatible Chromium executable can be supplied via `CHROMIUM_PATH`. The tests intercept all requests, including form posts and Google scripts.
3. For visual review, run `npm run build` and `npm run preview`, or use the Cloudflare branch preview. Review the menu, the two homepage actions and the mobile contact bar. Do not enter real contact data. Links that open a dialer, messaging app or mail client remain real links.
4. Confirm the production environment and the two custom domains below before merging. A merge to `main` can publish immediately.

## Build behavior

| Destination | Forms and measurement | Indexing |
| --- | --- | --- |
| Cloudflare Pages main build | Both forms enabled. Ads events require configured labels. | Five canonical pages plus a separate noindex 404 |
| Local development, ordinary local builds and branch previews | Submission disabled, no Google Ads tag | noindex |
| Legacy GitHub Pages | Redirect pages only | noindex |

The production gate checks Astro production mode, `CF_PAGES=1` and `CF_PAGES_BRANCH=main`. Do not set these manually on developer machines or previews. A deployment URL for a **main** build may serve production artifacts. Review changes on branch builds.

Use [the environment example](.env.example) and [the conversion setup guide](GOOGLE_ADS_CONVERSION_SETUP.md). Everything prefixed with `PUBLIC_` can be read by visitors. Keep private tokens and inbox credentials out of the repository and client variables.

- On production, an unset or blank `PUBLIC_FORM_ENDPOINT` retains the existing Formspree destination in [site.ts](src/data/site.ts). Confirm the recipient in Formspree. Changing the displayed email address does not configure notifications.
- Keep the existing Google Ads ID and form label in production. Phone, text and email each have an optional separate label. Redeploy after changing variables.
- Review disclosures and consent for the provider, measurement and session storage with the site owner before running ads. Changing a website release does not change Google Ads campaign settings.

## Host routing

Keep both `bearlakejason.com` and `www.bearlakejason.com` attached to the same Cloudflare project. [Pages middleware](functions/_middleware.js) redirects document requests from www and the bare project hostname to the matching HTTPS path on the main site. It preserves the query string, including ad click IDs. Branch hosts pass through. [Routes](public/_routes.json) exclude images and bundled assets to limit Functions requests. Monitor usage in Cloudflare. Avoid reverse redirects in the dashboard.

GitHub Pages serves only small static forwarding pages for the former project URLs. The redirect keeps the path, query and fragment with JavaScript and has a direct fallback for each known page. Cloudflare serves the full website.

## After release

- Confirm all five pages load, the production forms have the expected action and the mobile links reach the focused form headings. Check the portrait and sunset sizes in mobile network tools.
- Check the first response from each alias. Expect a 301 to the matching HTTPS URL, including the query. Missing documents and assets on the canonical domain should return 404. The following requests do not submit leads.

```bash
curl -sSI 'https://www.bearlakejason.com/contact/?utm_source=release&gclid=check%2B1'
curl -sSI 'https://bearlakejason.pages.dev/buying-and-selling/?utm_medium=release'
curl -sSI https://bearlakejason.com/release-check-missing/
curl -sSI https://bearlakejason.com/images/release-check-missing.webp
```

- Check [robots.txt](https://bearlakejason.com/robots.txt), [the sitemap](https://bearlakejason.com/sitemap-index.xml) and the five canonical URLs in the verified Search Console property. Submit the sitemap and compare nonbrand impressions and clicks by page and query over consecutive 28-day periods. Inspect mobile performance after real traffic returns.
- Arrange a clearly marked delivery test for each form with the recipient. Follow [the inbox and tag checks](GOOGLE_ADS_CONVERSION_SETUP.md) and [campaign preflight](GOOGLE_ADS_OPTIMIZATION.md) before any spend.

If the release breaks a contact path or routing, roll Cloudflare Pages back to the last known good production deployment, then revert or correct the change in Git. Recheck the production variables and affected links. The legacy Pages deployment is separate.
