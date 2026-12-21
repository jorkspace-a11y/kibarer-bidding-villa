'use strict';

const form = $('#bid-form');
const villa = $('#villa');
const amount = $('#amount');
const review = $('#review');
const formatIDR = new Intl.NumberFormat('id-ID');
const minimumOffer = 921_900_000;
const drafts = new Map();
let lastChoice = '';

for (const v of villas) {
  villa.add(new Option(`${v.name} · ${v.code}`, v.code));
}

function chooseVilla(code) {
  const v = villas.find(item => item.code === code);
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
  field.setAttribute('aria-describedby', help.id);
  field.addEventListener('input', () => setError(field, ''));
  field.addEventListener('blur', () => {
    if (!field.value) return;
    const message = validate(field);
    setError(field, message);
    if (field === amount && !message) amount.value = formatIDR.format(Number(digits()));
  });
}

form.addEventListener('submit', e => {
  e.preventDefault();
  fields.forEach(field => setError(field, validate(field)));
  const problem = fields.find(field => !field.validity.valid);
  if (problem) {
    problem.focus({preventScroll:true});
    problem.scrollIntoView({block:'center', behavior:'instant'});
    return;
  }
  const details = [
    ['Name', $('#name').value.trim()],
    ['Contact phone', $('#phone').value.trim()],
    ['Villa', villa.value],
    ['Proposed offer', 'Rp ' + formatIDR.format(Number(digits()))],
    ['Looking to buy', $('#timeline').selectedOptions[0].textContent]
  ];
  const summary = $('dl', review);
  summary.replaceChildren();
  for (const [label, value] of details) {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = label === 'Villa' ? villa.selectedOptions[0].textContent : value;
    summary.append(dt, dd);
  }
  const draft = ['Hi Kibarer Property, I’d like to make an offer on a villa.', '',
    ...details.map(([label, value]) => label + ': ' + value)].join('\n');
  const url = new URL('https://wa.me/6287700151000');
  url.searchParams.set('text', draft);
  $('#whatsapp').href = url.href;
  review.showModal();
});
$('.edit', review).addEventListener('click', () => {
  review.close();
  amount.focus({preventScroll:true});
  amount.scrollIntoView({block:'center', behavior:'instant'});
});
review.addEventListener('close', () => {
  $('#whatsapp').removeAttribute('href');
  $('dl', review).replaceChildren();
});
