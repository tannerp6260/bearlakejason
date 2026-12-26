import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const dist = resolve(process.env.DIST_DIR || 'dist');
const origin = 'https://site.invalid';
const endpoint = 'https://formspree.io/f/testonly';
const inquiry = '/contact/#inquiry';
const valuation = '/buying-and-selling/#valuation';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

async function mobileVisit(width, height) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  const requests = [];
  const errors = [];
  const awaitingAcceptance = Promise.withResolvers();

  // No request is forwarded, including the Google script. Inspect the local gtag queue only.
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.href === endpoint && request.method() === 'POST') {
      const body = new Response(request.postDataBuffer(), { headers: request.headers() });
      requests.push(Object.fromEntries(await body.formData()));
      const headers = { 'access-control-allow-origin': origin };
      if (requests.length === 1) {
        return route.fulfill({ status: 422, headers, json: { error: 'Try again' } });
      }
      if (requests.length === 2) {
        await awaitingAcceptance.promise;
      }
      return route.fulfill({ headers, json: { next: '/thanks' } });
    }
    if (url.origin !== origin || request.method() !== 'GET') return route.abort();
    const path = join(dist, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
    if (existsSync(path)) return route.fulfill({ path });
    if (request.resourceType() !== 'document') errors.push(`Missing ${url.pathname}`);
    return route.fulfill({ status: 404, path: join(dist, '404.html') });
  });

  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => errors.push(error.message));
  const form = page.locator('form[data-lead-attribution-form]');
  const status = form.getByRole('status');
  const events = () => page.evaluate(() => window.dataLayer
    .filter(e => e[0] === 'event' && e[1] === 'conversion').map(e => e[2]));
  async function checkWidth() {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `Horizontal overflow at ${width}px on ${page.url()}`);
  }
  async function followFormLink(selector, path) {
    await page.locator(`${selector} a[href="${path}"]`).first().click();
    await page.waitForURL(origin + path);
    await page.waitForFunction(() => {
      const target = document.querySelector(':target');
      const field = document.querySelector('input[name="name"]');
      const header = document.querySelector('header');
      return target && document.activeElement === target && field && header &&
        target.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 1 &&
        field.getBoundingClientRect().bottom < innerHeight;
    });
    await checkWidth();
    assert.equal(await form.getAttribute('action'), endpoint);
    assert.equal(await form.getAttribute('method'), 'POST');
    await form.locator('input[name="name"]').fill('Test visitor');
    await form.locator('input[type="tel"]').fill('202-555-0100');
  }
  async function checkAccepted(index) {
    await status.filter({ hasText: 'Thank you. Your message was sent.' }).waitFor();
    assert.equal(requests.length, index + 1);
    const data = requests[index];
    assert.equal(data.gclid, 'example');
    assert.equal(data.utm_campaign, 'cabins');
    assert.equal(data.landing_page, origin + '/');
    assert.equal(data.referrer, '');
    assert.equal(data.page_path, new URL(page.url()).pathname);
    assert.match(data.submission_id, /^[0-9a-f-]{36}$/);
    assert.deepEqual(await events(), [{ send_to: 'AW-123456789/testlead', transaction_id: data.submission_id }]);
  }

  try {
    await page.goto(origin + '/?gclid=example&utm_campaign=cabins&extra=private');
    await checkWidth();
    for (const [marker, href] of [['call', 'tel:+14357579069'], ['sms', 'sms:+14357579069']]) {
      await page.locator(`footer a[data-contact="${marker}"][href="${href}"]`).last().waitFor();
    }
    assert.equal(await page.locator('a[href="tel:+14358819774"][data-contact]').count(), 0);
    await followFormLink('footer', inquiry);
    const message = form.locator('textarea');
    await message.fill('Test question');
    await form.getByRole('button').click();
    await form.locator('[role="status"][data-error="true"]').waitFor();
    assert.equal(await message.inputValue(), 'Test question');
    assert.deepEqual(await events(), []);

    // Force a second submit while the provider is still handling the retry.
    await Promise.all([
      page.waitForRequest(request => request.url() === endpoint && request.method() === 'POST'),
      form.evaluate(el => { el.requestSubmit(); el.requestSubmit(); }),
    ]);
    await page.waitForFunction(() => document.querySelector('form button').matches(':disabled'));
    assert.deepEqual(await events(), []);
    awaitingAcceptance.resolve();
    await checkAccepted(1);
    assert.equal(requests[0].submission_id, requests[1].submission_id);

    await page.goto(origin + '/');
    await followFormLink('main', valuation);
    await form.locator('[name="property_address"]').fill('Test address');
    await form.getByRole('button').click();
    await checkAccepted(2);
    assert.notEqual(requests[1].submission_id, requests[2].submission_id);
    assert.equal(requests[2].form_type, 'Seller valuation request');

    for (const path of ['/about/', '/vacation-rental-investment-guide/']) {
      await page.goto(origin + path);
      await checkWidth();
    }
    const missing = await page.goto(origin + '/unlisted-page/');
    assert.equal(missing.status(), 404);
    await page.getByRole('heading', { name: 'Page not found' }).waitFor();
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex');
    await checkWidth();
    assert.deepEqual(errors, []);
    console.log(`Mobile checks passed at ${width} × ${height}`);
  } finally {
    awaitingAcceptance.resolve();
    await context.close();
  }
}

try {
  await mobileVisit(390, 844);
  await mobileVisit(360, 800);
} finally {
  await browser.close();
}
