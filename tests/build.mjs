import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const origin = 'https://bearlakejason.com';
const pages = ['/', '/about/', '/buying-and-selling/', '/contact/', '/vacation-rental-investment-guide/'];
const fixtures = {
  PUBLIC_FORM_ENDPOINT: 'https://formspree.io/f/testonly',
  PUBLIC_GOOGLE_ADS_CONVERSION_ID: 'AW-123456789',
  PUBLIC_GOOGLE_ADS_CONTACT_CONVERSION_LABEL: 'testlead',
  PUBLIC_GOOGLE_ADS_PHONE_CLICK_CONVERSION_LABEL: 'testphone',
  PUBLIC_GOOGLE_ADS_SMS_CLICK_CONVERSION_LABEL: 'testsms',
  PUBLIC_GOOGLE_ADS_EMAIL_CLICK_CONVERSION_LABEL: 'testemail',
};

function verifyBuild(dir, production) {
  const read = path => readFileSync(join(dir, path), 'utf8');
  const locs = path => [...read(path).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(read('robots.txt').includes(`Sitemap: ${origin}/sitemap-index.xml`));
  assert.deepEqual(locs('sitemap-index.xml'), [origin + '/sitemap-0.xml']);
  assert.deepEqual(locs('sitemap-0.xml').sort(), pages.map(path => origin + path).sort());

  const documents = new Map(pages.map(path => [path, read(path + 'index.html')]));
  documents.set('/404.html', read('404.html'));
  const titles = new Set();

  for (const [path, html] of documents) {
    const missing = path === '/404.html';
    const tracked = production && !missing;
    const inquiry = path === '/contact/' || path === '/buying-and-selling/';
    const check = (condition, message) => assert.ok(condition, `${path} — ${message}`);
    const asset = src => {
      const url = new URL(src, origin);
      check(url.origin === origin && statSync(join(dir, url.pathname)).size > 0, `Missing asset ${src}`);
    };

    // Astro escapes ampersands differently in attributes and text.
    const text = html.replace(/&(?:amp|#38);/g, '&');
    const metadata = Object.fromEntries([...text.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)]
      .map(([, key, value]) => [key, value]));
    const title = text.match(/<title>([^<]+)<\/title>/)?.[1];
    check(title && !titles.has(title), 'Missing or duplicate page title');
    titles.add(title);
    assert.equal(metadata.robots, tracked ? undefined : 'noindex', path);
    assert.equal(html.match(/<h1\b/g)?.length, 1, path);
    if (missing) {
      check(html.includes('Page not found') && !html.includes('rel="canonical"'), 'Invalid 404 page');
    } else {
      if (path === '/') check(title.includes('Utah & Idaho'), 'Check title entity encoding');
      assert.equal(title.match(/Jason Petersen/g)?.length, 1, path);
      check(html.includes(`<link rel="canonical" href="${origin + path}">`), 'Bad canonical');
      assert.equal(metadata['og:url'], origin + path, path);
      assert.equal(metadata['og:title'], title, path);
      check(metadata.description && metadata.description === metadata['og:description'], 'Bad description');
      check(metadata['og:image:alt'] && metadata['og:image']?.startsWith(origin + '/images/'), 'Bad social image');
      asset(metadata['og:image']);
      const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)?.[1] ?? '{}');
      assert.equal(schema['@type'], 'Person', path);
      assert.equal(schema.worksFor['@type'], 'RealEstateAgent', path);
      asset(schema.image);
      asset(schema.worksFor.logo);
    }

    for (const [, href] of html.matchAll(/<a\b[^>]* href="([^"]+)"/g)) {
      const url = new URL(href, origin + path);
      if (url.origin !== origin) continue;
      const target = documents.get(url.pathname);
      check(target && (!url.hash || target.includes(` id="${url.hash.slice(1)}"`)), `Broken link ${href}`);
    }
    for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
      check(img.includes(' width=') && img.includes(' height=') && img.includes(' alt='), 'Missing image attributes');
      asset(img.match(/ src="([^"]+)"/)?.[1]);
      const srcset = img.match(/ srcset="([^"]+)"/)?.[1];
      if (srcset) for (const item of srcset.split(',')) asset(item.trim().split(/\s+/)[0]);
    }

    assert.equal(html.includes('googletagmanager.com/gtag/js'), tracked, path);
    assert.equal(html.includes('AW-123456789'), tracked, path);
    assert.equal(/<form\b/.test(html), production && inquiry, path);
    assert.deepEqual(html.match(/https:\/\/formspree\.io\/f\/[\w-]+/g) ?? [],
      production && inquiry ? [fixtures.PUBLIC_FORM_ENDPOINT] : [], path);
    if (production && inquiry) {
      check(html.includes('data-google-ads-conversion-label="testlead"'), 'Missing lead label');
    } else if (inquiry) {
      check(/<fieldset\b[^>]* disabled\b/.test(html), 'Preview fields must be disabled');
    }
  }
}

const temp = mkdtempSync(join(tmpdir(), 'bearlake-build-'));
try {
  for (const branch of ['preview', 'main']) {
    const dir = join(temp, branch);
    // Set even the preview variables to catch accidental leakage from production.
    execFileSync(process.execPath, ['node_modules/astro/astro.js', 'build', '--outDir', dir], {
      stdio: 'inherit',
      env: { ...process.env, ...fixtures, ASTRO_TELEMETRY_DISABLED: '1', CF_PAGES: '1', CF_PAGES_BRANCH: branch },
    });
    verifyBuild(dir, branch === 'main');
    console.log(`Build checks passed for ${branch}`);
  }
  if (process.argv.includes('--browser')) {
    execFileSync(process.execPath, ['tests/browser.mjs'], {
      stdio: 'inherit', env: { ...process.env, DIST_DIR: join(temp, 'main') },
    });
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
