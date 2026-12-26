import assert from 'node:assert/strict';
import test from 'node:test';
import { bindContactForm } from '../src/scripts/contact.ts';

// Exercise the real submit handler without sending requests or touching a live Google tag.
function fixture(t, send = async () => Response.json({ next: '/thanks' })) {
  const listeners = {};
  const fields = { disabled: false };
  const status = { dataset: {}, focus() {} };
  const requests = [];
  const conversions = [];
  const form = {
    valid: true,
    dataset: { googleAdsConversionId: 'AW-test', googleAdsConversionLabel: 'lead' },
    getAttribute: () => 'https://example.invalid/form',
    querySelector: (sel) => sel === 'fieldset' ? fields : status,
    reportValidity: () => form.valid,
    addEventListener: (event, listener) => { listeners[event] = listener; },
    reset: t.mock.fn(),
  };

  const NativeFormData = globalThis.FormData;
  globalThis.FormData = class extends NativeFormData {
    constructor(input) {
      super();
      assert.equal(input, form);
      assert.equal(fields.disabled, false);
      this.set('name', 'Private name');
      this.set('gclid', 'test-click');
    }
  };
  globalThis.window = { gtag: (...args) => conversions.push(args) };
  t.after(() => {
    globalThis.FormData = NativeFormData;
    delete globalThis.window;
  });

  t.mock.method(globalThis, 'fetch', (url, init) => {
    assert.equal(url, 'https://example.invalid/form');
    requests.push(init);
    return send(init);
  });
  bindContactForm(form);
  const submit = () => listeners.submit(new Event('submit', { cancelable: true }));
  return { form, fields, status, requests, conversions, submit, edit: listeners.input };
}

test('one POST, then one conversion only after confirmation, with no contact details', async (t) => {
  let resolve;
  const pending = new Promise(r => { resolve = r; });
  const { fields, status, requests, conversions, submit, edit } = fixture(t, () => pending);
  const sending = submit();
  await submit();
  assert.equal(fields.disabled, true);
  assert.equal(requests.length, 1);
  assert.equal(conversions.length, 0);
  const { method, headers, body } = requests[0];
  assert.equal(method, 'POST');
  assert.equal(headers.Accept, 'application/json');
  assert.equal(body.get('gclid'), 'test-click');
  const id = body.get('submission_id');
  assert.match(id, /^[0-9a-f-]{36}$/);
  resolve(Response.json({ next: '/thanks' }));
  await sending;
  await submit();
  assert.equal(requests.length, 1);
  assert.deepEqual(conversions, [['event', 'conversion', { send_to: 'AW-test/lead', transaction_id: id }]]);
  assert.match(status.textContent, /was sent/);
  assert.equal(fields.disabled, false);

  edit();
  await submit();
  assert.notEqual(requests[1].body.get('submission_id'), id);
});

test('invalid form cannot post or record a lead', async (t) => {
  const { form, requests, conversions, submit } = fixture(t);
  form.valid = false;
  await submit();
  assert.equal(requests.length + conversions.length, 0);
});

for (const [name, fail] of [
  ['provider rejection', () => Response.json({ error: 'invalid' }, { status: 422 })],
  ['error in a 200 response', () => Response.json({ errors: [{ message: 'invalid' }], next: '/thanks' })],
  ['unrecognized JSON', () => Response.json({})],
  ['HTML challenge', () => new Response('<html>Challenge</html>')],
  ['timeout', () => { throw new DOMException('Aborted', 'AbortError'); }],
]) {
  test(name + ' preserves input, allows manual retry and sends no conversion', async (t) => {
    let retry = false;
    const { form, fields, status, conversions, requests, submit } = fixture(t, () =>
      retry ? Response.json({ ok: true }) : fail());
    await submit();
    assert.equal(fields.disabled, false);
    assert.equal(form.reset.mock.callCount(), 0);
    assert.equal(status.dataset.error, 'true');
    assert.equal(conversions.length, 0);
    assert.equal(requests.length, 1);
    retry = true;
    await submit();
    assert.equal(form.reset.mock.callCount(), 1);
    assert.equal(requests[1].body.get('submission_id'), requests[0].body.get('submission_id'));
    assert.equal(conversions.length, 1);
  });
}

for (const [name, tag] of [
  ['missing', undefined],
  ['throwing', () => { throw new Error('blocked'); }],
]) {
  test(name + ' Google tag cannot block or replay an accepted inquiry', async (t) => {
    const { submit, status, requests } = fixture(t);
    window.gtag = tag;
    await submit();
    await submit();
    assert.equal(requests.length, 1);
    assert.match(status.textContent, /was sent/);
  });
}
