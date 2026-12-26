import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { onRequest } from '../functions/_middleware.js';

for (const host of ['www.bearlakejason.com', 'bearlakejason.pages.dev']) {
  test(`${host} permanently redirects GET and HEAD with the original path and query`, async () => {
    for (const [method, scheme, suffix] of [
      ['GET', 'https', '/'],
      ['HEAD', 'https', '/contact/?utm_source=search&gclid=ab%2BC%3D&gbraid=b&wbraid=w'],
      ['GET', 'http', '/buying-and-selling/?utm_campaign=Bear%20Lake&ref=a+b&ref=2&empty='],
      ['GET', 'https', '/one%2Ftwo/subpage?x=%2f%3f%23'],
      ['GET', 'https', '//example.org/another-path'],
    ]) {
      const request = new Request(`${scheme}://${host}${suffix}`, { method });
      const response = await onRequest({ request, next: () => assert.fail('Expected a redirect') });
      assert.equal(response.status, 301);
      assert.equal(response.headers.get('location'), `https://bearlakejason.com${suffix}`);
    }
  });
}

test('the bare HTTP host upgrades to HTTPS without losing attribution', () => {
  const request = new Request('http://bearlakejason.com/contact/?gclid=test');
  const response = onRequest({ request, next: () => assert.fail('Expected HTTPS') });
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), 'https://bearlakejason.com/contact/?gclid=test');
});

async function expectPassthrough(url, method) {
  const request = new Request(url, { method });
  const downstream = new Response(null, { status: 404 });
  let calls = 0;
  const response = await onRequest({ request, next: () => { calls++; return downstream; } });
  assert.equal(calls, 1);
  assert.equal(response, downstream);
}

test('canonical, preview, unrelated and local hosts retain the downstream response', async () => {
  for (const host of [
    'bearlakejason.com',
    'feature.bearlakejason.pages.dev',
    'a9cd04b1.bearlakejason.pages.dev',
    'www.bearlakejason.com.example.org',
    'localhost:8788',
  ]) {
    await expectPassthrough(`https://${host}/missing/?utm_medium=cpc`, 'GET');
    await expectPassthrough(`https://${host}/`, 'HEAD');
  }
});

test('other methods are never redirected', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
    await expectPassthrough('https://www.bearlakejason.com/contact/', method);
    await expectPassthrough('https://bearlakejason.pages.dev/contact/', method);
  }
});

test('Pages invokes the handler for documents and skips bundled assets and images', async () => {
  const routes = JSON.parse(await readFile(new URL('../public/_routes.json', import.meta.url), 'utf8'));
  assert.deepEqual(routes, { version: 1, include: ['/*'], exclude: ['/_astro/*', '/images/*'] });
});
