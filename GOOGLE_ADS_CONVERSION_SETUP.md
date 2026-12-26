# Google Ads conversion setup

**Keep campaigns paused throughout verification and testing.** Check each campaign's own status before resolving any account hold and again afterward. Open the website directly for tests. Never click a live ad.

## Match the website to the conversion actions

In **Goals → Conversions → Summary**, inspect existing website actions first. For missing actions, use [manual setup](https://support.google.com/google-ads/answer/12718882?hl=en) for `bearlakejason.com`. The site already sends events. Avoid extra page-view rules, submit-button triggers or duplicate imports for the same inquiry.

| Website action | Production variable for the event label | Count | Campaign use |
| --- | --- | --- | --- |
| Accepted general inquiry or seller valuation | `PUBLIC_GOOGLE_ADS_CONTACT_CONVERSION_LABEL` | One | Primary after validation |
| Agent call click | `PUBLIC_GOOGLE_ADS_PHONE_CLICK_CONVERSION_LABEL` | One | Secondary |
| Agent text click | `PUBLIC_GOOGLE_ADS_SMS_CLICK_CONVERSION_LABEL` | One | Secondary |
| Agent email click | `PUBLIC_GOOGLE_ADS_EMAIL_CLICK_CONVERSION_LABEL` | One | Secondary |

[One](https://support.google.com/google-ads/answer/3438531?hl=en) counts one conversion per ad click for each action. A person can still appear under multiple actions. Review the campaign's selected goals, including custom goals, which [can bid on Secondary actions](https://support.google.com/google-ads/answer/11461796?hl=en). Exclude click actions from custom goals. Keep any Google-hosted lead form outside bidding until its separate delivery and follow-up process is proven.

## Configure the production build

1. In Cloudflare Pages, confirm the production branch is `main`. The build gate in [site.ts](src/data/site.ts) requires an Astro production build, `CF_PAGES=1` and `CF_PAGES_BRANCH=main`. Ordinary local and branch previews omit the Ads tag and disable form submission.
2. In the production environment, set `PUBLIC_GOOGLE_ADS_CONVERSION_ID` to the part of the Google event snippet's `send_to` before the slash, including the `AW-` prefix. Use the part after the slash as the corresponding label above. Both forms share the same action. Each optional click action has its own label. A missing label skips that event.
3. Verify the Formspree destination and notification recipient. Set `PUBLIC_FORM_ENDPOINT` explicitly. A blank production value uses the existing endpoint. Variables prefixed with `PUBLIC_` appear in the build, so keep secrets out of them.
4. Rebuild after changes. Check the production HTML for the expected destination and a single Google tag. Confirm a branch preview has neither an active form nor the production tag.

## Verify acceptance and delivery separately

Run `npm test`, `npm run check` and `npm run build`. With Playwright Chromium installed, run `node tests/build.mjs --browser` for [isolated preview and production builds](tests/build.mjs) and [mobile form tests](tests/browser.mjs). These use dummy labels and intercepted requests. Never deploy the fixtures.

- The [form handler](src/scripts/contact.ts) locks each valid request while pending. It attempts one conversion only after a successful provider response with recognized JSON. Rejection, timeout or an unrecognized response must retain the entries and send no conversion. Check for receipt before manually retrying an uncertain result.
- An available random `submission_id` also serves as the Ads `transaction_id` for [duplicate protection](https://support.google.com/google-ads/answer/6386790?hl=en). The same unchanged retry reuses the ID. A missing or failing tag must leave the accepted confirmation intact. Without JavaScript, enabled forms post directly without this conversion event.
- With permission from the receiving team, coordinate **one clearly marked test per form** at [Contact](https://bearlakejason.com/contact/#inquiry) and [Seller valuation](https://bearlakejason.com/buying-and-selling/#valuation). Use agreed test data in a clean browser session. Verify one accepted request, the correct form type, attribution, inbox receipt and usable reply details for each.
- With [Tag Assistant](https://tagassistant.google.com/), confirm one event with the intended label after each acceptance and no personal form data in its parameters. A direct test can pass without producing an ad-attributed conversion. Investigate stale diagnostics with these checks before drawing conclusions.

Leave campaigns paused. See [Search preflight](GOOGLE_ADS_OPTIMIZATION.md) for targeting and measurement checks.
