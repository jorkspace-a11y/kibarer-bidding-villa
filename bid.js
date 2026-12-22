'use strict';

const form = $('#bid-form');
const villa = $('#villa');
const amount = $('#amount');
const receipt = $('#receipt');
const endpoint = form.dataset.endpoint.trim();
const submit = $('button[type="submit"]', form);
const statusText = $('#bid-status');
const action = $('#bid-action');
const formatIDR = new Intl.NumberFormat('id-ID');
const minimumOffer = 921_900_000;
const drafts = new Map();
let lastChoice = '';
let pending = false;
let retry;

if (endpoint) {
  action.textContent = 'Submit my offer';
  $('#offer-step').textContent = 'Enter your offer in rupiah, your contact details and when you’d like to buy. Submit it here and keep your confirmation number.';
  $('#bid-note').textContent = 'Kibarer will receive your offer and contact details. We’ll show your reference here and send a confirmation to your WhatsApp number.';
}

for (const v of villas) {
  villa.add(new Option(`${v.name} · ${v.code}`, v.code));
}

function chooseVilla(code) {
  if (pending) return;
  const v = villas.find(item => item.code === code);
  statusText.textContent = '';
  if (lastChoice && lastChoice !== code) {
    drafts.set(lastChoice, amount.value);
    amount.value = drafts.get(code) || '';
    setError(amount, '');
  } else if (!lastChoice && !amount.value && drafts.has(code)) {
    amount.value = drafts.get(code);
    setError(amount, '');
  }
  villa.value = lastChoice = v ? code : '';
  $('#chosen').hidden = !v;
  $('#guide').hidden = !v?.openingIdr;
  $('#guide-price').textContent = v?.openingIdr ? 'Rp ' + v.openingIdr.map(formatIDR.format).join(' – ') : '';
  $('#asking-price').textContent = v ? 'Seller’s asking price Rp ' + formatIDR.format(v.askingIdr) : '';
  if (!v) return;
  const [src,alt] = v.photos[photoIndex.get(v)];
  $('#chosen img').src = 'assets/' + src;
  $('#chosen img').alt = alt;
  $('#chosen figcaption').textContent = `${v.name} · ${v.code} · ${v.tenure}${v.term ? ' · ' + v.term : ''}`;
  setError(villa, '');
}

villa.addEventListener('change', () => chooseVilla(villa.value));
$$('[data-bid],#main-bid').forEach(link => link.addEventListener('click', () => {
  const fromCover = window.scrollY < $('.hero').offsetHeight / 2;
  const selection = link.dataset.bid || active?.code || (fromCover ? villas[featured].code : villa.value);
  chooseVilla(selection);
}));
window.addEventListener('pageshow', () => chooseVilla(villa.value));

const fields = $$('input,select', form);
const digits = () => amount.value.trim().replace(/[.,\s]/g, '');

function validate(field) {
  const value = field.value.trim();
  if (field === villa && !villas.some(v => v.code === value)) return 'Choose one of the featured villas.';
  if (field === amount) {
    if (!value) return 'Enter your offer amount in rupiah.';
    const raw = digits();
    if (!/^(?:\d+|\d{1,3}([.,\s])\d{3}(?:\1\d{3})*)$/.test(value) ||
        !Number.isSafeInteger(Number(raw)) || !Number(raw)) return 'Enter a valid offer in whole rupiah.';
    if (Number(raw) < minimumOffer) return 'This offer is below the minimum. Please enter a higher amount.';
  }
  if (field.id === 'name' && !value) return 'Enter your full name.';
  if (field.id === 'phone' && (!/^\+?[\d\s().-]+$/.test(value) || !/^\d{7,15}$/.test(value.replace(/\D/g, '')))) {
    return 'Enter a phone number with 7 to 15 digits.';
  }
  if (field.id === 'timeline' && !value) return 'Choose a timeframe.';
  return '';
}

function setError(field, message) {
  field.setCustomValidity(message);
  field.setAttribute('aria-invalid', String(Boolean(message)));
  const label = field.closest('label');
  label.classList.toggle('invalid', Boolean(message));
  $('small', label).textContent = message;
}
for (const field of fields) {
  const help = $('small', field.closest('label'));
  help.id = field.id + '-error';
  help.setAttribute('aria-live', 'polite');
  field.setAttribute('aria-describedby', field === amount ? 'guide ' + help.id : help.id);
  field.addEventListener('input', () => {
    statusText.textContent = '';
    setError(field, '');
  });
  field.addEventListener('blur', () => {
    if (!field.value) return;
    const message = validate(field);
    setError(field, message);
    if (field === amount && !message) amount.value = formatIDR.format(Number(digits()));
  });
}

function openDraft(offer) {
  const lines = [
    'Hi Kibarer Property, I’d like to make a private offer.', '',
    'Villa: ' + villa.selectedOptions[0].textContent,
    'Proposed offer: Rp ' + formatIDR.format(offer.amountIdr),
    'Name: ' + offer.name,
    'WhatsApp: ' + offer.phone,
    'Looking to buy: ' + $('#timeline').selectedOptions[0].textContent
  ];
  const url = new URL('https://wa.me/6287700151000');
  url.searchParams.set('text', lines.join('\n'));
  window.open(url.href, '_blank', 'noopener,noreferrer');
}

function showReceipt(result, offer) {
  const summary = $('dl', receipt);
  summary.replaceChildren();
  for (const [label, value] of [
    ['Villa', villa.selectedOptions[0].textContent],
    ['Your offer', 'Rp ' + formatIDR.format(offer.amountIdr)],
    ['Reference', result.bidId]
  ]) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    summary.append(dt, dd);
  }
  let message = 'Kibarer will follow up with you directly.';
  if (result.whatsappStatus === 'sent') message = 'We’ve sent a confirmation to your WhatsApp number.';
  if (result.whatsappStatus === 'queued') message = 'Your WhatsApp confirmation is on its way.';
  if (result.whatsappStatus === 'failed') message = 'We couldn’t send your WhatsApp confirmation. Keep this reference. You don’t need to submit again.';
  $('#receipt-note').textContent = message + ' The owner still needs to review your offer.';
  receipt.showModal();
}

function setPending(busy) {
  pending = busy;
  form.setAttribute('aria-busy', String(busy));
  for (const control of [...fields, submit]) control.disabled = busy;
  action.textContent = busy ? 'Submitting…' : 'Submit my offer';
}

async function sendOffer(offer) {
  setPending(true);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let result;
  try {
    const url = new URL(endpoint, location.href);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error('Invalid bid endpoint');
    const body = JSON.stringify(offer);
    // An identical retry uses the original ID, even after a lost response.
    if (retry?.body !== body) retry = {body, requestId: crypto.randomUUID()};
    const response = await fetch(url, {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
      body: JSON.stringify({...offer, requestId: retry.requestId}),
      signal: controller.signal
    });
    if (!response.ok) {
      if (response.status === 429) {
        statusText.textContent = 'Please wait a moment before trying again.';
        return;
      }
      if (response.status === 422 || response.status === 400) {
        statusText.textContent = 'Please check the offer amount and your contact details, then try again.';
        return;
      }
      throw Error('Could not confirm offer');
    }
    result = await response.json();
    if (result?.status !== 'received' || typeof result.bidId !== 'string' ||
        !result.bidId.trim() || result.bidId.length > 100) throw Error('Invalid receipt');
  } catch {
    statusText.textContent = 'We couldn’t confirm your offer. Your details are still here. Please try again or contact Kibarer.';
    return;
  } finally {
    clearTimeout(timeout);
    setPending(false);
  }
  retry = undefined;
  showReceipt(result, offer);
  drafts.delete(offer.villaCode);
  amount.value = '';
}

form.addEventListener('submit', e => {
  e.preventDefault();
  if (pending) return;
  statusText.textContent = '';
  fields.forEach(field => setError(field, validate(field)));
  const problem = fields.find(field => !field.validity.valid);
  if (problem) {
    problem.focus({preventScroll:true});
    problem.scrollIntoView({block:'center', behavior:'instant'});
    return;
  }
  const offer = {
    villaCode: villa.value, amountIdr: Number(digits()), currency: 'IDR',
    name: $('#name').value.trim(), phone: $('#phone').value.trim(),
    timeline: $('#timeline').value, source: 'bidding-villa'
  };
  if (endpoint) sendOffer(offer);
  else openDraft(offer);
});
$('#receipt-done').addEventListener('click', () => receipt.close());
