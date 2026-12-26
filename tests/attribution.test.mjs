import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { attributionFields } from '../src/scripts/attribution.ts';

const site = 'https://example.invalid';
function tab() {
  const data = new Map();
  const sessionStorage = {
    setItem(key, value) { data.set(key, value); },
    getItem(key) { return data.get(key) ?? null; },
  };
  const visit = (path, referrer = '') => attributionFields(new URL(path, site), referrer, { sessionStorage });
  return { data, sessionStorage, visit };
}

test('a direct visit keeps a blank original referrer even on internal navigation', () => {
  const { visit } = tab();
  visit('/?extra=private#fragment');
  const form = visit('/contact/?unrelated=private', site + '/?extra=private');
  assert.equal(form.landing_page, site + '/');
  assert.equal(form.referrer, '');
  assert.equal(form.page_path, '/contact/');
  assert.equal(form.gclid, '');
});

test('store only supported campaign parameters, landing origin/path and external referrer origin', () => {
  const { visit, data } = tab();
  visit('/a/?gclid=Ab%2BC%3D&gbraid=G&wbraid=W&utm_source=google&utm_medium=cpc' +
    '&utm_campaign=Bear+Lake&utm_term=cabin&utm_content=A&email=private#private',
    'https://search.invalid/private?q=private');
  const form = visit('/contact/', site + '/a/');
  assert.equal(form.referrer, 'https://search.invalid');
  assert.equal(form.landing_page, site + '/a/');
  assert.equal(form.gclid, 'Ab+C=');
  assert.equal(form.gbraid, 'G');
  assert.equal(form.wbraid, 'W');
  assert.equal(form.utm_source, 'google');
  assert.equal(form.utm_medium, 'cpc');
  assert.equal(form.utm_campaign, 'Bear Lake');
  assert.equal(form.utm_term, 'cabin');
  assert.equal(form.utm_content, 'A');
  assert.doesNotMatch(JSON.stringify([form, ...data.values()]), /private/);
});

test('a later partial campaign replaces all previous tags without changing first touch', () => {
  const { visit } = tab();
  visit('/about/');
  visit('/?gclid=A&utm_source=google&utm_campaign=cabins');
  visit('/?utm_source=social');
  const form = visit('/contact/');
  assert.equal(form.landing_page, site + '/about/');
  assert.equal(form.first_gclid, 'A');
  assert.equal(form.first_utm_campaign, 'cabins');
  assert.equal(form.first_utm_source, 'google');
  assert.equal(form.gclid, '');
  assert.equal(form.utm_campaign, '');
  assert.equal(form.utm_source, 'social');
  const next = visit('/?wbraid=Second');
  assert.equal(next.first_gclid, 'A');
  assert.equal(next.utm_source, '');
  assert.equal(next.wbraid, 'Second');
});

test('restoring a cached form reads updated tags without replaying its old campaign', () => {
  const { visit, sessionStorage } = tab();
  visit('/contact/?gclid=first');
  visit('/?utm_source=social');
  const form = attributionFields(new URL('/contact/?gclid=first', site), '', { sessionStorage }, true);
  assert.equal(form.first_gclid, 'first');
  assert.equal(form.gclid, '');
  assert.equal(form.utm_source, 'social');
});

test('invalid, blank and oversized tags are ignored', () => {
  const { visit } = tab();
  const form = visit('/?utm_term=private%40example.invalid&utm_campaign=https%3A%2F%2Fprivate.invalid' +
    '&utm_source=%20&gclid=' + 'Z'.repeat(513), 'javascript:private');
  for (const field of ['utm_term', 'utm_campaign', 'utm_source', 'gclid', 'referrer']) {
    assert.equal(form[field], '');
  }
});

test('denied, corrupt and full storage do not prevent current-page attribution', () => {
  const page = new URL('/contact/?utm_source=search', site);
  const denied = { get sessionStorage() { throw new Error('blocked'); } };
  assert.equal(attributionFields(page, '', denied).utm_source, 'search');
  const { visit, sessionStorage } = tab();
  sessionStorage.getItem = () => '{bad JSON';
  sessionStorage.setItem = () => { throw new Error('quota'); };
  assert.equal(visit('/contact/?utm_source=search').utm_source, 'search');
});

// Run the same inline script the layout ships, with no network or navigation APIs.
test('secondary clicks are passive and require an exact Jason target, a marker and a label', async () => {
  const component = await readFile(new URL('../src/components/analytics/GoogleAdsTracking.astro', import.meta.url), 'utf8');
  const script = component.match(/<script is:inline define:vars=[^>]+>([\s\S]*?)<\/script>/)[1];
  const contacts = {
    call: { href: 'tel:+10000000001', label: 'phone' },
    sms: { href: 'sms:+10000000001', label: 'message' },
    email: { href: 'mailto:test@example.invalid', label: 'mail' },
  };
  const events = [];
  let listener;
  const window = { gtag: (type, name, payload) => {
    if (type === 'event') events.push([name, payload.send_to]);
  } };
  const document = { addEventListener(type, handler, options) {
    assert.equal(type, 'click');
    assert.equal(options.passive, true);
    listener = handler;
  } };
  class Element {}
  runInNewContext(script, { contacts, googleAdsConversionId: 'AW-TEST', document, window, Element });
  const click = (contact, href, extras) => {
    const target = new Element();
    target.closest = () => ({ dataset: { contact }, getAttribute: () => href });
    listener({ target, button: 0, ...extras });
  };
  click('call', contacts.call.href);
  click('sms', contacts.sms.href + '?body=Hello');
  click('email', contacts.email.href);
  click('call', 'tel:+10000000002');
  click(undefined, contacts.call.href);
  click('sms', contacts.call.href);
  click('call', contacts.call.href, { ctrlKey: true });
  click('call', contacts.call.href, { defaultPrevented: true });
  contacts.email.label = '';
  click('email', contacts.email.href);
  window.gtag = undefined;
  click('call', contacts.call.href);
  assert.deepEqual(events, [
    ['conversion', 'AW-TEST/phone'],
    ['conversion', 'AW-TEST/message'],
    ['conversion', 'AW-TEST/mail'],
  ]);
});
