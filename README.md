# Bear Lake Jason Website

A fast, static, mobile-first Astro website for Jason Petersen, REALTOR® / Associate Broker with Bear Lake View Realty. The site is designed for Bear Lake real estate lead generation and long-term organic SEO.

## Work locally

Use Node 24. The site uses Astro, TypeScript and Tailwind CSS.

```bash
npm ci
npm run dev
```

Local and branch previews disable form submission and Google Ads. A normal `npm run build` creates a local preview in `dist`. Run `npm run preview` to view that build.

## Check changes

```bash
npm run verify
npx playwright install chromium
npm run test:browser
```

The first command checks types, unit tests, links, metadata, images, the sitemap, the 404 and production versus preview behavior. The mobile browser tests simulate accepted and rejected inquiries and intercept all network requests. See [deployment and rollback](DEPLOYMENT.md) for release checks.

## Publishing

Cloudflare Pages builds `main` at [BearLakeJason.com](https://bearlakejason.com). The legacy GitHub Pages project forwards its old URLs. Production uses the original Formspree endpoint unless overridden. Review [conversion setup](GOOGLE_ADS_CONVERSION_SETUP.md) and [Search campaign checks](GOOGLE_ADS_OPTIMIZATION.md) before advertising.

## Replacing photos, logo, and headshot

Local assets are stored in `public/images/` so the site does not rely on remote image URLs:

- `public/images/headshots/jp_headshot.png` — Jason's professional headshot, used in the header and About page.
- `public/images/scenery/bearlake_sunset2.jpeg` — cropped Bear Lake sunset hero image expected by the home page.
- `public/images/scenery/bearlake_sunset.jpeg` — fallback Bear Lake sunset hero image if the cropped sunset image is not present.
- `public/images/logo/bearlakeviewrealty_logo.png` — Bear Lake View Realty brokerage logo.
- `public/images/logo/bear-lake-jason-mark.svg` — approved site mark if desired.

The dev server and build generate WebP sizes under `public/images/responsive/`. Keep the original filenames, or update the relevant image paths and alt text in the Astro pages. See `public/images/README.md` and `CONTENT_UPDATE_GUIDE.md` for the image checklist.

## Content updates

Most reusable content lives in `src/data/`:

- `site.ts` — business details, agent and brokerage phone numbers, email target, domain, form endpoint state, disclaimers.
- `navigation.ts` — primary navigation.
- `services.ts` — home page service cards.
- `towns.ts` — Garden City, Fish Haven, Laketown, and St. Charles content.

## Production notes

- The site no longer depends on the GitHub Pages `/bearlakejason` base path.
- Astro sitemap generation is enabled for the production domain.
- Testimonials and ratings are not displayed until real, approved source material is available.
- Contact forms should be tested against the configured endpoint before launch.
- License numbers are intentionally omitted until provided.
- Rental-aware content avoids rental-income, occupancy, resale-value, and investment-performance promises.
