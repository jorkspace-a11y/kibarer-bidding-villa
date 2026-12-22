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

// The real price remains one readable, selectable string. Only the temporary
// visual layer moves, and it contains no duplicate text or intermediate values.
function animateFigures(element, previousText = '') {
  const current = element.textContent;
  if (motion.matches || !current || current === previousText) return;
  const layer = document.createElement('i');
  layer.className = 'price-motion';
  layer.setAttribute('aria-hidden', 'true');
  let delay = 0;
  let last;
  for (let i = 0; i < current.length; i++) {
    const digit = current[i];
    const figure = document.createElement('i');
    figure.dataset.glyph = digit;
    layer.append(figure);
    if (!/\d/.test(digit) || digit === previousText[i]) continue;
    figure.className = 'price-digit';
    figure.style.setProperty('--offset', digit < previousText[i] ? '-.32em' : '.32em');
    figure.style.animationDelay = Math.min(delay, 96) + 'ms';
    delay += 14;
    last = figure;
  }
  if (!last) return;
  last.addEventListener('animationend', () => layer.remove());
  last.addEventListener('animationcancel', () => layer.remove());
  $('.price-motion', element)?.remove();
  element.append(layer);
}

function createVillaPicker() {
  const label = villa.closest('label');
  const picker = document.createElement('div');
  picker.className = 'villa-picker';
  picker.innerHTML = `
    <button id="villa-trigger" type="button" role="combobox" aria-expanded="false"
      aria-required="true" aria-controls="villa-options" aria-describedby="villa-error">
      <span></span>${icon('chevron')}
    </button>
    <div id="villa-options" role="listbox" aria-label="Villa" hidden></div>`;
  const trigger = $('button', picker);
  const options = $('#villa-options', picker);
  const items = villas.map((v, i) => {
    const item = document.createElement('div');
    item.id = 'option-' + v.slug;
    item.setAttribute('role', 'option');
    item.innerHTML = '<img alt="" loading="lazy"><span></span>' + icon('arrow');
    $('span', item).textContent = villa.options[i + 1].label;
    item.addEventListener('click', () => select(i));
    options.append(item);
    return item;
  });
  let cursor;

  function highlight(index) {
    cursor = Math.max(0, Math.min(items.length - 1, index));
    items.forEach((item, i) => item.classList.toggle('highlight', i === cursor));
    const item = items[cursor];
    trigger.setAttribute('aria-activedescendant', item.id);
    if (item.offsetTop < options.scrollTop) options.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > options.scrollTop + options.clientHeight) {
      options.scrollTop = item.offsetTop + item.offsetHeight - options.clientHeight;
    }
  }
  function open() {
    trigger.focus({preventScroll:true});
    const rect = trigger.getBoundingClientRect();
    const spaceAbove = rect.top - $('header').offsetHeight;
    const spaceBelow = innerHeight - rect.bottom;
    const up = spaceBelow < 240 && spaceAbove > spaceBelow;
    options.classList.toggle('above', up);
    options.style.maxHeight = Math.max(80, (up ? spaceAbove : spaceBelow) - 10) + 'px';
    items.forEach((item, i) => {
      const v = villas[i];
      const [src, , thumb] = v.photos[photoIndex.get(v)];
      $('img', item).src = 'assets/photos/thumbs/' + photoFile(thumb || src);
    });
    options.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    highlight(villa.selectedIndex - 1);
  }
  function close() {
    options.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
  }
  function select(index) {
    villa.value = villas[index].code;
    villa.dispatchEvent(new Event('change', {bubbles:true}));
    trigger.focus({preventScroll:true});
  }
  function sync() {
    close();
    $('span', trigger).textContent = villa.selectedOptions[0].label;
    items.forEach((item, i) => item.setAttribute('aria-selected', String(i === villa.selectedIndex - 1)));
  }
  trigger.addEventListener('click', () => options.hidden ? open() : close());
  trigger.addEventListener('keydown', event => {
    const {key} = event;
    if (event.ctrlKey || event.metaKey) return;
    const match = villas.findIndex(v => v.name[0].toLowerCase() === key.toLowerCase());
    if (match < 0 && !['Enter', ' ', 'Escape', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return;
    if (key === 'Escape' && options.hidden) return;
    event.stopPropagation();
    event.preventDefault();
    if (key === 'Escape') return close();
    if (!options.hidden && (key === 'Enter' || key === ' ')) return select(cursor);
    const opening = options.hidden;
    if (opening) open();
    if (match >= 0) {
      const start = opening ? villa.selectedIndex - 1 : cursor;
      const next = villas.findIndex((v, i) => i > start && v.name[0].toLowerCase() === key.toLowerCase());
      highlight(next < 0 ? match : next);
    } else if (key === 'Home') highlight(0);
    else if (key === 'End') highlight(items.length - 1);
    else if (!opening) highlight(cursor + (key === 'ArrowDown' ? 1 : -1));
  });
  options.addEventListener('mousedown', event => event.preventDefault());
  trigger.addEventListener('blur', close);
  document.addEventListener('pointerdown', event => {
    if (!options.hidden && !picker.contains(event.target)) close();
  });

  // Keep the original select as the form's source of truth.
  villa.classList.add('sr-only');
  villa.setAttribute('aria-hidden', 'true');
  villa.tabIndex = -1;
  label.htmlFor = trigger.id;
  label.after(picker);
  sync();
  return {trigger, sync};
}
const villaPicker = createVillaPicker();

function chooseVilla(code) {
  if (pending) return;
  if (lastChoice !== code) resetHandoff();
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
  villaPicker.sync();
  $('#chosen').hidden = !v;
  $('#guide').hidden = !v?.openingIdr;
  const price = $('#guide-price');
  const previous = price.textContent;
  price.textContent = v?.openingIdr ? 'Rp ' + v.openingIdr.map(formatIDR.format).join(' – ') : '';
  animateFigures(price, previous);
  $('#asking-price').textContent = v ? 'Seller’s asking price Rp ' + formatIDR.format(v.askingIdr) : '';
  explorer.setProperty(v);
  explorer.refresh();
  if (!v) return;
  previewVilla(v, photoIndex.get(v));
  $('#chosen figcaption').textContent = `${v.name} · ${v.code} · ${v.tenure}${v.term ? ' · ' + v.term : ''}`;
  setError(villa, '');
}

function previewVilla(v, index) {
  const [src,alt] = v.photos[index];
  const image = $('#chosen img');
  if (image.getAttribute('src') !== 'assets/photos/' + src) {
    image.classList.remove('resolved');
    image.onload = () => image.classList.add('resolved');
    image.src = 'assets/photos/' + src;
    image.alt = alt;
  }
}

document.addEventListener('villa-photo', ({detail}) => {
  if (detail.villa.code === villa.value) previewVilla(detail.villa, detail.index);
});
villa.addEventListener('change', () => chooseVilla(villa.value));
$$('[data-bid],#main-bid').forEach(link => link.addEventListener('click', () => {
  const fromCover = window.scrollY < $('.hero').offsetHeight / 2;
  const selection = link.dataset.bid || active?.code || (fromCover ? villas[featured].code : villa.value);
  chooseVilla(selection);
}));
window.addEventListener('pageshow', () => chooseVilla(villa.value));

const fields = $$('input:not([type="range"]),select', form);
const digits = () => amount.value.trim().replace(/[.,\s]/g, '');
const wholeRupiah = /^(?:\d+|\d{1,3}([.,\s])\d{3}(?:\1\d{3})*)$/;

// The slider explores a neighborhood of the published prices. Only #amount
// supplies a bid. A pointer resting on the track never creates an offer.
function createOfferExplorer() {
  const entry = document.createElement('div');
  const label = amount.closest('label');
  label.before(entry);
  entry.append(label);
  const panel = document.createElement('div');
  panel.className = 'offer-explorer';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="offer-scale">
      <span class="offer-rail" aria-hidden="true"></span>
      <input id="offer-slider" type="range" step="1000000" aria-label="Adjust your offer in rupiah" aria-describedby="guide">
    </div>
    <div class="offer-legend" aria-hidden="true"><span>Opening range</span><span>Asking price</span></div>
    <p id="offer-difference" role="status" aria-atomic="true"></p>
    <details id="offer-breakdown" hidden>
      <summary>Price breakdown</summary>
      <dl></dl>
    </details>`;
  entry.append(panel);
  const slider = $('#offer-slider', panel);
  const delta = $('#offer-difference', panel);
  const breakdown = $('#offer-breakdown', panel);
  const list = $('dl', breakdown);
  const percent = new Intl.NumberFormat('en', {maximumFractionDigits:2});
  const step = Number(slider.step);
  const currency = n => 'Rp ' + formatIDR.format(n);
  let property;
  let ratios = [];

  function setProperty(v) {
    if (property === v) return;
    property = v;
    panel.hidden = !v?.openingIdr;
    breakdown.open = false;
    if (panel.hidden) return;
    const [low, high] = v.openingIdr;
    const min = Math.max(Math.ceil(minimumOffer / step), Math.floor((2 * low - v.askingIdr) / step)) * step;
    const max = Math.ceil((2 * v.askingIdr - high) / step) * step;
    const fraction = n => 100 * (n - min) / (max - min) + '%';
    slider.min = min;
    slider.max = max;
    panel.style.setProperty('--band-left', fraction(low));
    panel.style.setProperty('--band-right', fraction(high));
    panel.style.setProperty('--ask', fraction(v.askingIdr));
    list.replaceChildren();
    ratios = [];
    function addRatio(label, denominator, unit) {
      if (!(denominator > 0)) return;
      const name = document.createElement('dt');
      const value = document.createElement('dd');
      name.textContent = label;
      list.append(name, value);
      ratios.push({value, denominator, unit});
    }
    addRatio('Land · ' + v.land + ' m²', Number(v.land.replaceAll(',', '')), 'm²');
    addRatio('Building · ' + v.building + ' m²', Number(v.building.replaceAll(',', '')), 'm²');
    if (v.tenure === 'Leasehold') addRatio('Lease · ' + v.term, parseInt(v.term, 10), 'year');
  }

  function refresh() {
    if (panel.hidden) return;
    const offer = validate(amount) ? null : Number(digits());
    const ask = property.askingIdr;
    const [low, high] = property.openingIdr;
    const outside = offer && (offer < Number(slider.min) || offer > Number(slider.max));
    slider.value = offer ?? (low + high) / 2;
    panel.classList.toggle('has-amount', !!offer && !outside);
    slider.setAttribute('aria-valuetext', !offer ? 'No offer entered' :
      currency(offer) + (outside ? ', outside the slider range' : ''));
    breakdown.hidden = !offer;
    if (!offer) {
      delta.textContent = '';
      return;
    }
    const difference = Math.abs(offer - ask);
    const pct = difference / ask * 100;
    const share = pct < .01 ? '<0.01' : percent.format(pct);
    delta.textContent = !difference ? 'At asking price · Rp 0 difference (0%)' :
      currency(difference) + ' (' + share + '%) ' + (offer < ask ? 'below' : 'above') + ' asking';
    for (const {value, denominator, unit} of ratios) {
      value.textContent = currency(Math.round(offer / denominator)) + ' / ' + unit;
    }
  }
  slider.addEventListener('input', () => {
    if (pending || panel.hidden) return;
    const n = slider.valueAsNumber;
    const ask = property.askingIdr;
    // One stop maps to the seller's exact figure, including the final rupiah.
    amount.value = formatIDR.format(n === Math.round(ask / step) * step ? ask : n);
    amount.dispatchEvent(new Event('input', {bubbles:true}));
  });
  return {setProperty, refresh, slider};
}
const explorer = createOfferExplorer();

// Regroup only existing separators that we own. Malformed paste, decimal
// amounts and mixed units stay visible for the original validator to reject.
let beforeEdit;
amount.addEventListener('beforeinput', () => { beforeEdit = amount.value; });
amount.addEventListener('input', event => {
  const old = beforeEdit;
  beforeEdit = undefined;
  if (!amount.value || event.isComposing) return;
  const editingGroup = old && /^\d{1,3}(?:\.\d{3})+$/.test(old) &&
    (event.inputType?.startsWith('delete') || /^\d+$/.test(event.data));
  if (!editingGroup && !wholeRupiah.test(amount.value.trim())) return;
  const value = digits();
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) return;
  const formatted = formatIDR.format(Number(value));
  if (formatted === amount.value) return;
  const offset = amount.selectionStart;
  const right = amount.value.slice(offset).replace(/\D/g, '').length;
  const forward = event.inputType === 'deleteContentForward';
  amount.value = formatted;
  let cursor = formatted.length;
  for (let n = right; n && cursor; cursor--) {
    if (formatted[cursor - 1] !== '.') n--;
  }
  if (!forward && formatted[cursor - 1] === '.') cursor--;
  amount.setSelectionRange(cursor, cursor);
});

function validate(field) {
  const value = field.value.trim();
  if (field === villa && !villas.some(v => v.code === value)) return 'Choose one of the featured villas.';
  if (field === amount) {
    if (!value) return 'Enter your offer amount in rupiah.';
    const raw = digits();
    if (!wholeRupiah.test(value) ||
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
  if (field === villa) villaPicker.trigger.setAttribute('aria-invalid', String(Boolean(message)));
  const label = field.closest('label');
  label.classList.toggle('invalid', Boolean(message));
  const help = $('small', label);
  if (help.textContent !== message) help.textContent = message;
}
for (const field of fields) {
  const help = $('small', field.closest('label'));
  help.id = field.id + '-error';
  help.setAttribute('aria-live', 'polite');
  field.setAttribute('aria-describedby', field === amount ? 'guide ' + help.id : help.id);
  field.addEventListener('input', () => {
    statusText.textContent = '';
    resetHandoff();
    setError(field, '');
    if (field === amount) explorer.refresh();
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
  action.textContent = 'Reopen WhatsApp';
  $('#bid-note').textContent = 'Tap Send in WhatsApp to deliver your offer. If WhatsApp didn’t open, try again.';
}

const originalAction = action.textContent;
const originalNote = $('#bid-note').textContent;
$('#bid-note').setAttribute('role', 'status');
function resetHandoff() {
  if (endpoint || action.textContent === originalAction) return;
  action.textContent = originalAction;
  $('#bid-note').textContent = originalNote;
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
  for (const control of [...fields, villaPicker.trigger, explorer.slider, submit]) control.disabled = busy;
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
  explorer.refresh();
}

form.addEventListener('submit', e => {
  e.preventDefault();
  if (pending) return;
  statusText.textContent = '';
  fields.forEach(field => setError(field, validate(field)));
  const problem = fields.find(field => !field.validity.valid);
  if (problem) {
    const visible = problem === villa ? villaPicker.trigger : problem;
    visible.focus({preventScroll:true});
    visible.scrollIntoView({block:'center', behavior:'instant'});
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
