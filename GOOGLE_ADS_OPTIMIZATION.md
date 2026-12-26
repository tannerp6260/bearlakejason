# Google Search campaign preflight

Complete this review with campaigns paused. A successful deployment or account verification does not authorize a launch.

## Check campaign settings

1. Verify each campaign is paused independently of any [account hold](https://support.google.com/adspolicy/answer/9872152?hl=en). Confirm the correct advertiser and payer in Google's verification flow. Recheck campaign status after verification.
2. Complete the [conversion and delivery checks](GOOGLE_ADS_CONVERSION_SETUP.md). Use the verified website form as the primary goal with **Count = One**. Review the actual goals selected for the campaign. Keep phone, text and email taps secondary and outside custom goals.
3. For an initial Search test, leave Display expansion and Search partners off. Keep broad match, Performance Max and automated conversion bidding on hold while evaluating lead quality. Use exact and phrase matches for the two intents below.
4. Check [Google's U.S. housing rules](https://support.google.com/adspolicy/answer/16701755?hl=en). Avoid targeting or excluding people by gender, age, parental status, marital status or ZIP code. Keep brokerage and licensing disclosures visible. Avoid unsupported claims about rankings, prices, income or occupancy.

| Search intent | Example phrase | Page to inspect on mobile |
| --- | --- | --- |
| Find a local agent | “Bear Lake real estate agent” | [Home](https://bearlakejason.com/) with a clear path to [general inquiry](https://bearlakejason.com/contact/#inquiry) |
| Sell a property | “Bear Lake home valuation” | [Seller valuation](https://bearlakejason.com/buying-and-selling/#valuation) |

Open each URL directly and check the form heading and first field clear the sticky navigation. Verify alternate hosts preserve the path and campaign query when redirecting. Only advertise specific listings or inventory access the destination can deliver.

## Check attribution and privacy

The [attribution script](src/scripts/attribution.ts) keeps one record in tab-scoped session storage. The [click handler](src/components/analytics/GoogleAdsTracking.astro) observes matching agent links marked with `data-contact`. It excludes the brokerage phone and lets native navigation proceed immediately.

| Form fields | Expected result |
| --- | --- |
| `landing_page`, `referrer`, `page_path` | Original origin and path without query or fragment, original external referrer origin if available, and current form path. Direct visits retain a blank referrer. |
| `gclid`, `gbraid`, `wbraid`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content` | Latest valid tagged visit. Each new tagged visit replaces the whole set. Untagged navigation preserves it. |
| `first_*` | Populated values from the first tagged visit, even when that differs from the original landing. |

In isolated tests, follow a tagged visit with a different source alone. Confirm that previous click IDs disappear from the latest fields and remain in the first fields. Blocked storage can limit attribution to the current page. Forms must still work.

Keep names, addresses, contact details, listing links and messages out of URLs, campaign parameters, Ads events and public test records. Restrict access to lead records. Check the visitor notice covers Formspree, Ads measurement, session storage, retention and contact options. Confirm [disclosure and consent requirements](https://support.google.com/google-ads/answer/1722022?hl=en) for the audience before tracking.

## Review lead quality

If separately approved to run, review search terms weekly by network and landing page. Consider negatives for hotels, campgrounds, boat rentals, jobs and unrelated locations. Check actual queries before excluding rental terms that may indicate a property buyer.

Record source, property question, successful contact, qualification and appointment privately. Deduplicate people across channels. Compare qualified inquiries against accepted forms and click actions separately. A tap alone cannot establish a conversation. If no credible inquiries appear by the agreed review point, pause and investigate query relevance, landing pages and delivery.
