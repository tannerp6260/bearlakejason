type Result = 'accepted' | 'rejected' | 'unconfirmed';

async function postInquiry(endpoint: string, body: FormData): Promise<Result> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body,
      signal: controller.signal,
      redirect: 'error',
    });
    if (!response.ok) return response.status >= 500 ? 'unconfirmed' : 'rejected';

    // Formspree returns a JSON "next" destination. Never follow it or count an HTML challenge.
    const result = await response.json();
    if (result?.error || result?.errors?.length || result?.ok === false) return 'rejected';
    return typeof result?.next === 'string' || result?.ok === true ? 'accepted' : 'unconfirmed';
  } catch {
    // A timeout or lost response can happen after acceptance. Never automatically replay a lead.
    return 'unconfirmed';
  } finally {
    clearTimeout(timeout);
  }
}

function recordLead(form: HTMLFormElement, id?: string) {
  const { googleAdsConversionId, googleAdsConversionLabel } = form.dataset;
  if (!googleAdsConversionId || !googleAdsConversionLabel) return;
  try {
    const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
    gtag?.('event', 'conversion', {
      send_to: `${googleAdsConversionId}/${googleAdsConversionLabel}`,
      ...(id && { transaction_id: id }),
    });
  } catch {
    // Tracking is best effort. The inquiry has already been accepted.
  }
}

export function bindContactForm(form: HTMLFormElement) {
  const endpoint = form.getAttribute('action');
  const fields = form.querySelector('fieldset');
  const status = form.querySelector<HTMLElement>('[role="status"]');
  if (!endpoint || !fields || !status || typeof fetch !== 'function' || typeof AbortController !== 'function') return;

  let accepted = false;
  let submissionId: string | undefined;
  form.addEventListener('input', () => {
    if (fields.disabled) return;
    accepted = false;
    submissionId = undefined;
    status.textContent = '';
  });

  form.addEventListener('submit', async (event) => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    if (fields.disabled || accepted || !form.reportValidity()) return;

    // Snapshot before disabling the fieldset, since disabled inputs are omitted from FormData.
    const body = new FormData(form);
    submissionId ??= globalThis.crypto?.randomUUID?.();
    if (submissionId) body.set('submission_id', submissionId);
    fields.disabled = true;
    status.dataset.error = 'false';
    status.textContent = 'Sending…';
    const result = await postInquiry(endpoint, body);
    fields.disabled = false;

    if (result === 'accepted') {
      accepted = true;
      form.reset();
      status.textContent = 'Thank you. Your message was sent.';
      status.focus();
      recordLead(form, submissionId);
    } else {
      status.dataset.error = 'true';
      status.textContent = result === 'rejected'
        ? 'Your message was not sent. Check your details and try again, or call or text Jason.'
        : 'We couldn’t confirm delivery. Please call or text Jason before trying again.';
      status.focus();
    }
  });
}
