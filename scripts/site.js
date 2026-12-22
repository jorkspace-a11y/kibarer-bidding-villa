'use strict';

const villas = [
  {
    slug: 'ubud', name: 'Ubud', code: 'VL2941', beds: 4, baths: 5, askingIdr: 6_432_303_338,
    openingIdr: [6_160_000_000, 6_300_000_000],
    land: '484', building: '231', tenure: 'Leasehold', term: '24 years',
    copy: 'Opening at Rp 6.16 billion leaves about Rp 272 million to negotiate. A higher-priced four-bedroom villa in Ubud has the same lease term but 193 m² more floor space. We wouldn’t use its asking price as a benchmark here.',
    listing: 'leasehold/ubud/villa-for-lease-in-ubud',
    photos: [
      ['ubud-pool.webp', 'Pool and open dining pavilion', 'ubud-3.jpg'],
      ['ubud.jpg', 'Shaded lounge beside the pool'],
      ['ubud-4.jpg', 'Dining table under a vaulted roof'],
      ['ubud-5.jpg', 'Kitchen overlooking the garden'],
      ['ubud-detail.jpg', 'Bedroom opening onto the pool'],
      ['ubud-6.jpg', 'Bathroom with a planted courtyard']
    ]
  },
  {
    slug: 'ungasan', name: 'Ungasan', code: 'VL3187', beds: 2, baths: 2, askingIdr: 1_277_523_409,
    openingIdr: [1_220_000_000, 1_250_000_000],
    land: '400', building: '275', tenure: 'Leasehold', term: '11 years',
    copy: 'The asking price works out to Rp 116 million a year over the 11 years left on the lease. Start near Rp 1.25 billion if this 2012 villa needs little work. If the inspection flags repairs, price them before bidding.',
    listing: 'leasehold/bukit/stylish-two-bedroom-balinese-villa-for-lease-in-ungasan',
    photos: [
      ['ungasan-pool.webp', 'Pool terrace and tropical garden', 'ungasan-3.jpg'],
      ['ungasan-front.webp', 'Thatched roof above the two bedrooms', 'ungasan.jpg'],
      ['ungasan-detail.jpg', 'Sun loungers on the terrace'],
      ['ungasan-4.jpg', 'Garden gazebo'],
      ['ungasan-5.jpg', 'Open living room by the pool'],
      ['ungasan-6.jpg', 'Double bedroom']
    ]
  },
  {
    slug: 'pejeng', name: 'Pejeng', code: 'VL3440', beds: 4, baths: 4, askingIdr: 9_807_448_937,
    openingIdr: [9_330_000_000, 9_490_000_000],
    land: '1,500', building: '405', tenure: 'Freehold', term: '',
    copy: 'A three-bedroom freehold on an equally large plot in the Ubud area is listed at Rp 9.17 billion. We’d allow another Rp 160–320 million for Pejeng’s fourth bedroom and 86 m² of extra floor space.',
    listing: 'freehold/ubud/spacious-four-bedroom-property-for-sale-in-ubud-pejeng-vl3440',
    photos: [
      ['pejeng-front.webp', 'Two-storey villa seen from the lawn', 'pejeng-2.jpg'],
      ['pejeng-pool.webp', 'Swimming pool and sun terrace', 'pejeng.jpg'],
      ['pejeng-3.jpg', 'Upstairs lounge with a pool table'],
      ['pejeng-4.jpg', 'Sitting area under timber rafters'],
      ['pejeng-5.jpg', 'Dining area and garden doors'],
      ['pejeng-6.jpg', 'Timber staircase in the living room']
    ]
  }
];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const photoFile = file => file.replace(/\.jpg$/, '.webp');
const portraitSizes = '(max-aspect-ratio: 2/3) 74vh, 110vw';
const firstPhotos = new Set(villas.flatMap(v => v.photos.map(([src]) => src).filter(s => s.endsWith('.webp'))));
const portrait = file => {
  const full = 'assets/photos/portrait/' + photoFile(file);
  if (!firstPhotos.has(file)) return full;
  const stem = full.slice(0,-5);
  return stem + '-768.webp 768w, ' + stem + '-1344.webp 1344w, ' + full + ' 2160w';
};
const sources = file => {
  const webp = photoFile(file);
  const source = file === webp ? webp : 'full/' + webp;
  return `assets/photos/${source} 2048w, assets/photos/4k/${webp}?v=2 3840w`;
};
// A cover must fill the screen height as well as its width. Use the widest
// shot in this set for the height calculation. The gallery shows full frames.
const sceneSizes = '(max-aspect-ratio: 8/5) 160vh, 100vw';
const fullListing = v => 'https://www.villabalisale.com/realestate-property/for-sale/villa/' + v.listing;
// Reviewed 22 Dec 2026. Keep editorial ranges separate from form validation.
// Suppress stale advice if a new asking price falls into or below the range.
for (const v of villas) {
  const [low, high] = v.openingIdr || [];
  if (!(low > 0 && low < high && high < v.askingIdr) ||
      !v.openingIdr.every(n => Number.isSafeInteger(n) && n % 10_000_000 === 0)) {
    v.openingIdr = null;
    continue;
  }
  v.rangeBillions = v.openingIdr.map(n => (n / 1e9).toFixed(2)).join('–');
  const below = price => (100 * (1 - price / v.askingIdr)).toFixed(1);
  v.belowAsk = `${below(high)}–${below(low)}%`;
}
const photoIndex = new Map(villas.map(v => [v, 0]));
const bidLink = (v, comparison = false) => {
  const label = 'Place a bid';
  return `<a class="${comparison ? 'text-link' : 'button'}" data-bid="${v.code}" href="#offer" aria-label="${label} on ${v.name}">${label}</a>`;
};
const idr = n => 'Rp ' + n.toLocaleString('id-ID');
const architecture = [
  { feature:'Open dining pavilion beside the pool', second:1, closing:2 },
  { feature:'Thatched roof, pool terrace and garden gazebo', second:3, closing:4 },
  { feature:'Two storeys, upstairs lounge and garden', second:2, closing:4 }
];
const viewingLink = v => 'https://wa.me/6287700151000?text=' + encodeURIComponent(
  `Hello Kibarer, I’d like to arrange a viewing of the ${v.name} villa (${v.code}). When would be convenient?`
);
// The vertical garden detail can be as tall as the desktop viewport.
const sideSizes = v => v.slug === 'ungasan'
  ? '(max-width: 700px) 94vw, (max-aspect-ratio: 5/1) 160vh, 30vw'
  : '(max-width: 700px) 94vw, (max-width: 900px) 42vw, 26vw';
const sideSources = file => (file.endsWith('.jpg') ? 'assets/photos/' + file + ' 1050w, ' : '') + sources(file);
function companion(v, index) {
  const [file, description] = v.photos[index];
  return `<button type="button" class="companion" data-index="${index}" aria-label="View ${description.toLowerCase()} in ${v.name}">
    <img loading="lazy" decoding="async" src="assets/photos/${file}" sizes="${sideSizes(v)}" srcset="${sideSources(file)}" alt="">
    <span>${description} ${icon('expand')}</span>
  </button>`;
}
const listingLink = v => `<a class="text-link" href="${fullListing(v)}" target="_blank" rel="noopener noreferrer" aria-label="View full listing for ${v.name}">Full listing</a>`;

function thumbnails(v) {
  return v.photos.map(([src, alt, thumb], i) =>
    `<button type="button" data-index="${i}" aria-label="View ${alt.toLowerCase()}" aria-pressed="${!i}"><img loading="lazy" decoding="async" src="assets/photos/thumbs/${photoFile(thumb || src)}" alt=""></button>`
  ).join('');
}

// All templated data comes from the static listing inventory. Form input is rendered as text.
$('#locations').innerHTML = villas.map(v =>
  `<a href="#${v.slug}"><img loading="lazy" decoding="async" src="assets/photos/thumbs/${v.slug}.webp" alt="">
    <span>${v.name}<small>${v.beds} bedrooms · ${v.tenure}</small></span>${icon('arrow')}</a>`
).join('');

$('#villas').innerHTML = villas.map((v,i) => `
  <section class="stage" id="${v.slug}" aria-labelledby="${v.slug}-heading">
    <div class="scene">
      <div class="exposure"><picture>
        <source media="(max-aspect-ratio: 3/4)" sizes="${portraitSizes}" srcset="${portrait(v.photos[0][0])}">
        <img class="scene-image" decoding="async" loading="lazy" fetchpriority="low" alt="${v.photos[0][1]}" src="assets/photos/${v.photos[0][0]}" srcset="${sources(v.photos[0][0])}" sizes="${sceneSizes}">
      </picture></div>
      ${v.slug === 'ungasan' ? companion(v, architecture[i].second) : ''}
      <div class="shade"></div>
      <div class="stage-top">
        <span class="eyebrow">${v.code}</span>
        <button type="button" class="expand" aria-label="View photos of ${v.name}">${icon('expand')} View photos</button>
      </div>
      <div class="stage-info">
        <div class="place">
          <p class="eyebrow">${v.tenure}${v.term ? ' · ' + v.term : ''}</p>
          <h2 id="${v.slug}-heading">${v.name}</h2>
          <p class="facts">${v.beds} bedrooms &nbsp;·&nbsp; ${v.baths} bathrooms &nbsp;·&nbsp; ${v.land} m² land</p>
        </div>
        <p class="view-caption" aria-live="polite">${v.photos[0][1]}</p>
      </div>
      <div class="photo-row">
        <div class="thumbs">${thumbnails(v)}</div>
        ${listingLink(v)}
      </div>
    </div>
    <div class="about">
      ${v.slug !== 'ungasan' ? companion(v, architecture[i].second) : ''}
      <div class="value">
        <p class="eyebrow">${v.name} · ${v.building} m² building</p>
        ${v.openingIdr ? `<div class="villa-price">Suggested opening bid <span>Rp ${v.rangeBillions} billion</span>
          <small>${v.belowAsk} below asking</small></div>` : ''}
        <p class="asking">Asking price <span>${idr(v.askingIdr)}</span></p>
      </div>
      <div class="bid-context">
        ${v.openingIdr ? `<p>${v.copy}</p>` : ''}
        <div class="links">${bidLink(v)}
          <a class="text-link" target="_blank" rel="noopener noreferrer" href="${viewingLink(v)}" aria-label="Arrange a viewing in ${v.name}">Arrange a viewing</a>
        </div>
      </div>
    </div>
  </section>`).join('');

// The secondary view gets its own full-width frame on compact screens.
const narrowTour = matchMedia('(max-width:700px)');
const gazebo = $('#ungasan .companion');
function positionGazebo() {
  if (narrowTour.matches) $('#ungasan .about').append(gazebo);
  else $('#ungasan .exposure').after(gazebo);
}
positionGazebo();
narrowTour.addEventListener('change', positionGazebo);

const rows = [
  ['Asking price', v => `<span class="table-ask">${idr(v.askingIdr)}</span>`],
  ['Opening bid', v => v.openingIdr ? `<span class="table-price">Rp <span>${v.rangeBillions}</span> billion</span>` : 'See listing'],
  ['Below asking', v => v.belowAsk || 'N/A'],
  ['Bedrooms', v => v.beds], ['Bathrooms', v => v.baths],
  ['Land', v => v.land + ' m²'], ['Building', v => v.building + ' m²'],
  ['Architecture', v => architecture[villas.indexOf(v)].feature],
  ['Tenure', v => v.tenure + (v.term ? `<span class="term">${v.term}</span>` : '')]
];
$('#comparison').innerHTML = `<table>
  <caption class="sr-only">Villa specifications and listing links</caption>
  <thead><tr><td></td>${villas.map(v => `<th scope="col"><a href="#${v.slug}">
    <span class="picture"><img src="assets/photos/${v.slug}.jpg" loading="lazy" alt=""></span>
    <span>${v.name}</span><small>${v.code}</small></a></th>`).join('')}</tr></thead>
  <tbody>${rows.map(([label,read]) => `<tr><th scope="row">${label}</th>${villas.map(v => `<td>${read(v)}</td>`).join('')}</tr>`).join('')}</tbody>
  <tfoot><tr><td></td>${villas.map(v => `<td>${bidLink(v,true)}${listingLink(v)}</td>`).join('')}</tr></tfoot>
</table>`;

// The viewing enquiry never carries a price or a form field.
function setViewing(v) {
  const [file, description] = v.photos[architecture[villas.indexOf(v)].closing];
  const photo = $('#viewing img');
  $('#viewing-title em').textContent = v.name;
  $('#viewing a').href = viewingLink(v);
  photo.alt = description;
  photo.sizes = '(max-aspect-ratio: 3/4) 105vh, 100vw';
  photo.srcset = sources(file);
  photo.src = 'assets/photos/' + file;
}
function syncViewing() {
  const v = villas.find(v => v.code === $('#villa').value) || villas[featured];
  setViewing(v);
}
document.addEventListener('DOMContentLoaded', syncViewing);
$('#villa').addEventListener('change', syncViewing);
document.addEventListener('click', e => {
  if (e.target.closest('[data-bid], #main-bid')) syncViewing();
});
document.addEventListener('villa-photo', ({detail}) => {
  const {villa:v, index} = detail;
  const [src] = v.photos[index];
  const side = $('#' + v.slug + ' .companion');
  const alternate = architecture[villas.indexOf(v)].second;
  const next = index === alternate ? 0 : alternate;
  if (Number(side.dataset.index) !== next) {
    const [file, caption] = v.photos[next];
    side.dataset.index = next;
    side.setAttribute('aria-label', 'View ' + caption.toLowerCase() + ' in ' + v.name);
    $('img', side).srcset = sideSources(file);
    $('img', side).src = 'assets/photos/' + file;
    $('span', side).firstChild.textContent = caption + ' ';
  }
  const image = $$('#comparison .picture img')[villas.indexOf(v)];
  image.src = 'assets/photos/' + src;
  if (!motion.matches) image.animate([{clipPath:'inset(0 0 55% 0)'},{clipPath:'inset(0)'}],{duration:460,easing:'ease-out'});
});

const header = $('#header');
const menu = $('#menu');
const picker = $('#picker');
const locations = $('#locations');
let galleryPosition = null;
function setLocations(open) {
  picker.setAttribute('aria-expanded', String(open));
  locations.hidden = !open;
}
function setMenu(open) {
  header.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  setLocations(false);
}
menu.addEventListener('click', event => {
  const opening = !header.classList.contains('open');
  setMenu(opening);
  if (opening && event.detail === 0) picker.focus({preventScroll: true});
});
matchMedia('(max-width: 820px)').addEventListener('change', () => setMenu(false));
picker.addEventListener('click', () => setLocations(locations.hidden));
document.addEventListener('click', e => {
  if (e.target.closest('a') || !header.contains(e.target)) setMenu(false);
  else if (!e.target.closest('.location-menu')) setLocations(false);
});
document.addEventListener('focusin', e => {
  if (!header.contains(e.target)) setMenu(false);
  else if (!e.target.closest('.location-menu')) setLocations(false);
  if (!galleryPosition && e.target.closest('main,footer') && e.target.matches(':focus-visible')) {
    const box = e.target.getBoundingClientRect();
    if (box.top < header.offsetHeight || box.bottom > innerHeight) {
      e.target.scrollIntoView({block:'center', behavior:'instant'});
    }
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!locations.hidden) {
    setLocations(false);
    picker.focus();
  } else if (header.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

const hero = $('.hero');
const covers = $$('.covers img');
const panels = villas.map(v => $('#' + v.slug));
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const motion = { get matches() { return root.hasAttribute('data-still'); } };
const motionButtons = [$('#motion'), $('#motion-top')];
$('#year').textContent = new Date().getFullYear();
function syncMotion() {
  const choice = root.dataset.motion;
  root.toggleAttribute('data-still', choice ? choice === 'reduced' : systemMotion.matches);
  resetTimelines();
  for (const button of motionButtons) {
    button.textContent = motion.matches ? 'Enable motion' : 'Reduce motion';
  }
  $('#motion-top').hidden = !systemMotion.matches && !motion.matches;
  if (motion.matches) {
    endIntro();
    finishCover();
  }
  requestFrame();
}
function toggleMotion(event) {
  const button = event.currentTarget;
  const before = button.getBoundingClientRect().top;
  root.dataset.motion = motion.matches ? 'full' : 'reduced';
  try { localStorage.setItem('villa-motion', root.dataset.motion); } catch {}
  syncMotion();
  if (!motion.matches && button.id === 'motion-top' && window.scrollY < 10) {
    introEnded = false;
    root.classList.remove('intro-done');
  }
  if (button.id === 'motion') {
    window.scrollBy({top:button.getBoundingClientRect().top - before, behavior:'instant'});
  } else if (button.hidden) {
    $('#explore').focus({preventScroll: true});
  }
}
motionButtons.forEach(button => button.addEventListener('click', toggleMotion));
let featured = 0;
let active = null;

// A swipe changes the visible image only when horizontal intent is clear.
function swipe(element, move) {
  let start, startWidth;
  element.addEventListener('touchstart', e => {
    start = e.touches.length === 1 && !e.target.closest('a,button,.thumbs') ? e.touches[0] : null;
    startWidth = window.innerWidth;
  }, {passive: true});
  element.addEventListener('touchcancel', () => { start = null; }, {passive: true});
  element.addEventListener('touchend', e => {
    const from = start, to = e.changedTouches[0];
    start = null;
    // Coordinates from opposite sides of a rotation do not describe a swipe.
    if (!from || !to || from.identifier !== to.identifier || startWidth !== window.innerWidth) return;
    const dx = to.clientX - from.clientX;
    const dy = to.clientY - from.clientY;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) move(dx < 0 ? 1 : -1);
  }, {passive: true});
}

const names = $('.villa-names');
const choices = $$('button', names);
const photos = covers.map(img => img.parentElement);
function primeCover(i) {
  const img = covers[i];
  if (!img.dataset.src) return;
  const source = img.previousElementSibling;
  source.srcset = source.dataset.srcset;
  img.srcset = img.dataset.srcset;
  img.src = img.dataset.src;
  delete img.dataset.src;
}
// The opening photograph gets the network first. On touch, anticipate a swipe.
hero.addEventListener('touchstart', () => {
  if (!navigator.connection?.saveData) primeCover((featured + 1) % covers.length);
}, {once:true, passive:true});

const explore = $('#explore');
let visible = 0;
let preview = null;
let requested = 0;
let wipe = null;
let backing;
let introEnded = false;

function endIntro() {
  if (introEnded) return;
  introEnded = true;
  root.classList.add('intro-done');
}
// Wheel and touch input move the page immediately. The opening masks can
// finish on their own without jumping to their final frame on first scroll.

// One live image per villa. Never uncover a frame that is still decoding.
function finishCover() {
  const transitions = wipe ? photos.flatMap(layer => layer.getAnimations()) : [];
  for (const animation of transitions) animation.cancel();
  wipe = null;
  backing?.remove();
  backing = null;
  photos.forEach((layer, i) => {
    layer.style.zIndex = i === visible ? 1 : 0;
    layer.style.visibility = i === visible ? 'visible' : 'hidden';
  });
}
async function revealCover(index, direction) {
  const ticket = ++requested;
  if (index === visible) return;
  primeCover(index);
  const img = covers[index];
  if (!img.complete || !img.naturalWidth) {
    try { await img.decode(); } catch { return; }
  }
  if (ticket !== requested) return;
  const old = visible;
  visible = index;
  covers.forEach((item, i) => item.classList.toggle('current', i === visible));
  if (motion.matches || !img.animate) return finishCover();
  // Reversing a hover halfway through follows the same edge back.
  if (wipe && wipe.back === index) {
    wipe.back = old;
    wipe.animations.forEach(animation => animation.reverse());
    return;
  }
  const incoming = photos[index];
  const outgoing = photos[old];
  const dir = direction || Math.sign(index - old);
  // Keep the existing stack underneath the new layer until its mask is full.
  // Three fast changes can reuse its bottom photo while both others are masked.
  if (wipe && !backing && incoming.style.visibility === 'visible') {
    backing = incoming.cloneNode(true);
    backing.querySelector('img').classList.remove('current');
    backing.setAttribute('aria-hidden','true');
    backing.style.zIndex = 0;
    incoming.parentNode.append(backing);
  }
  incoming.getAnimations().forEach(a => a.cancel());
  incoming.style.zIndex = 1 + Math.max(...photos.map(layer => +layer.style.zIndex));
  incoming.style.visibility = 'visible';
  const timing = {duration: preview === null ? 970 : 810, easing:'cubic-bezier(.65,0,.15,1)', fill:'both'};
  const front = incoming.animate([
    {clipPath: dir > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', transform:'scale(1.064)'},
    {clipPath:'inset(0 0 0 0)', transform:'scale(1)'}
  ], timing);
  const back = outgoing.animate([
    {translate:'0% 0', scale:'1'},
    {translate:(-1.4 * dir) + '% 0', scale:'1.034'}
  ], timing);
  wipe = {back:old, animations:[front,back]};
  front.onfinish = () => {
    if (wipe?.animations[0] === front) finishCover();
  };
}

function indicate(index) {
  const button = choices[index];
  const left = button.offsetLeft, width = button.offsetWidth;
  names.style.setProperty('--line-x', left + 'px');
  names.style.setProperty('--line-w', width + 'px');
  choices.forEach((item,i) => item.classList.toggle('lit', i === index));
}
function previewCover(index) {
  if (preview === index) return;
  preview = index;
  const target = index ?? featured;
  indicate(target);
  revealCover(target);
}
// Browser history stores a pixel offset for each hash entry. Keep the
// corresponding order too, so Back can restore that offset into the right villa.
function rememberOrder() {
  if (history.state?.villaFirst === featured) return;
  try { history.replaceState({...history.state, villaFirst:featured}, ''); } catch {}
}
function resumeOrder() {
  const first = history.state?.villaFirst;
  if (Number.isInteger(first) && villas[first] && first !== featured) {
    changeCover(first - featured);
  } else {
    rememberOrder();
  }
  requestFrame();
}
function changeCover(delta) {
  const previous = featured;
  featured = (featured + delta + villas.length) % villas.length;
  preview = null;
  indicate(featured);
  revealCover(featured, Math.sign(delta));
  if (featured === previous) {
    if (typeof chooseVilla === 'function') {
      chooseVilla(villas[featured].code);
      setViewing(villas[featured]);
    }
    return;
  }
  const v = villas[featured];
  covers.forEach((el, i) => {
    el.setAttribute('aria-hidden', String(i !== featured));
  });
  choices.forEach((button,i) => button.setAttribute('aria-pressed', String(i === featured)));
  const label = document.createElement('span');
  label.textContent = 'Explore ' + v.name;
  explore.replaceChildren(label);
  explore.hash = v.slug;
  if (!motion.matches) {
    label.animate([{clipPath:'inset(0 100% -5px 0)'},{clipPath:'inset(0 0% -5px 0)'}],
      {duration:430, easing:'cubic-bezier(.2,.7,.2,1)'});
  }
  // Scrolling and the explore link both take the visitor to the chosen villa first.
  villas.forEach((_,i) => $('#villas').append(panels[(i + featured) % villas.length]));
  rememberOrder();
  if (typeof chooseVilla === 'function') {
    chooseVilla(v.code);
    setViewing(v);
  }
  resetTimelines();
  frame();
}
choices.forEach((button,i) => {
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') previewCover(i);
  });
  button.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    const rect = button.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    button.style.setProperty('--drift', (x * 5).toFixed(1) + 'px');
  });
  button.addEventListener('pointerleave', () => button.style.removeProperty('--drift'));
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) previewCover(i);
  });
  button.addEventListener('click', () => changeCover(i - featured));
});
names.addEventListener('pointerleave', () => previewCover(null));
names.addEventListener('focusout', e => {
  if (!names.contains(e.relatedTarget)) previewCover(null);
});
window.addEventListener('blur', () => previewCover(null));
swipe(hero, changeCover);
finishCover();
const nameObserver = new ResizeObserver(() => indicate(preview ?? featured));
choices.forEach(button => nameObserver.observe(button));

// Nudge the label without moving its hit area.
for (const button of [...choices, ...$$('a.button, .expand, .links .text-link')]) {
  const label = Array.from(button.childNodes).find(n => n.nodeType === 3 && n.textContent.trim());
  if (!label) continue;
  const slot = document.createElement('span');
  slot.className = 'roll';
  slot.textContent = label.textContent.trim();
  label.replaceWith(slot);
}
// Let the rule follow the entry point. Keyboard focus uses the centred rule.
for (const link of $$('main .text-link, #main-bid')) {
  link.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    const box = link.getBoundingClientRect();
    link.style.setProperty('--entry', (event.clientX - box.left) + 'px');
  });
  link.addEventListener('pointerleave', () => link.style.removeProperty('--entry'));
}
const navigation = $('#navigation');
function underline(link) {
  if (!link || innerWidth <= 820) return;
  const rect = link.getBoundingClientRect();
  navigation.style.setProperty('--nav-x', rect.left - navigation.getBoundingClientRect().left + 'px');
  navigation.style.setProperty('--nav-w', rect.width + 'px');
  navigation.classList.add('tracking');
}
for (const link of $$('#picker, #navigation > a')) {
  link.addEventListener('pointerenter', () => underline(link));
  link.addEventListener('focus', () => underline(link));
}
navigation.addEventListener('pointerleave', () => navigation.classList.remove('tracking'));
navigation.addEventListener('focusout', () => navigation.classList.remove('tracking'));
window.addEventListener('resize', () => navigation.classList.remove('tracking'));

// Natural scrolling drives the camera push and the title. Sections remain ordinary anchors.
const cap = n => Math.max(0, Math.min(1, n));
const nativeTimeline = CSS.supports('animation-timeline: view()');
const heroBase = $('.hero-base');
const tourEnd = $('#compare');
const chapters = panels.map(panel => ({
  scene: $('.scene', panel),
  layers: $$('.exposure picture, .place h2, .place .eyebrow, .facts, .scene .shade', panel),
  amount: $('.villa-price span', panel),
  entered:false
}));
function resetTimelines() {
  if (nativeTimeline) return;
  for (const chapter of chapters) {
    chapter.animations = null;
    chapter.progress = null;
  }
}
if (!nativeTimeline) {
  window.addEventListener('resize', resetTimelines);
  $('#villas').addEventListener('focusout', () => { resetTimelines(); requestFrame(); });
}
function updateChapters() {
  const height = window.innerHeight;
  // Read geometry together. Native view timelines need no further JS work
  // once a property's opening amount has appeared.
  const rects = chapters.map(c => nativeTimeline && c.entered ? null : c.scene.getBoundingClientRect());
  chapters.forEach((chapter, i) => {
    const rect = rects[i];
    if (!rect) return;
    const progress = cap((height - rect.top) / (height + rect.height));
    if (!nativeTimeline && progress !== chapter.progress) {
      // Scrub the same CSS keyframes in engines without view timelines.
      chapter.animations ??= chapter.layers.flatMap(layer => layer.getAnimations())
        .filter(animation => animation.playState === 'paused');
      chapter.progress = progress;
      for (const animation of chapter.animations) animation.currentTime = 1000 * progress;
    }
    if (chapter.amount && !chapter.entered && progress > .49 && progress < .90 &&
        typeof animateFigures === 'function') {
      chapter.entered = true;
      animateFigures(chapter.amount);
    }
  });
}
let queued = false;
let lastViewport;
function saveGalleryPosition(stage) {
  // Only keep a real desktop scrollbar's width. Overlay scrollbars need none.
  root.classList.toggle('reserve-gutter', window.innerWidth > root.clientWidth);
  const height = hero.offsetHeight;
  galleryPosition = {stage, offset: -stage.getBoundingClientRect().top / height};
}
function alignChapter(position, height) {
  const delta = position.stage.getBoundingClientRect().top + position.offset * height;
  if (Math.abs(delta) > .75) window.scrollBy({top:delta, behavior:'instant'});
}
function restoreGalleryPosition() {
  if (galleryPosition) alignChapter(galleryPosition, hero.offsetHeight);
  galleryPosition = null;
  requestFrame();
}
// Anchor the same part of the scene across rotation and breakpoint changes.
// URL bar and keyboard movement alone must never write to scroll position.
function preserveChapter(h) {
  if (!lastViewport || lastViewport.width === window.innerWidth) return;
  const anchor = galleryPosition || lastViewport;
  if (anchor.stage) alignChapter(anchor, h);
}
function frame() {
  queued = false;
  const h = hero.offsetHeight;
  preserveChapter(h);
  const y = Math.max(0, window.scrollY);
  const rects = panels.map(el => el.getBoundingClientRect());
  const i = rects.findIndex(r => r.top <= h * .48 && r.bottom > h * .48);
  active = villas[i] || null;

  // The price panels reflow independently of photo height. While two villas
  // share the screen, pin the visible seam on rotation, even in reverse order.
  const incoming = rects.findIndex(r => r.top >= -1 && r.top < h);
  const anchor = incoming < 0 ? i : incoming;
  const end = Math.max(...rects.map(r => r.bottom));
  const atEnd = end >= -1 && end < h;
  lastViewport = {
    width: window.innerWidth,
    stage: atEnd ? tourEnd : panels[anchor],
    offset: -(atEnd ? end : rects[anchor]?.top ?? 0) / h
  };
  if (!motion.matches) updateChapters();
  header.classList.toggle('solid', y > h * .65);
  const visibility = !motion.matches && y > h * .46 ? 'hidden' : '';
  if (heroBase.style.visibility !== visibility) heroBase.style.visibility = visibility;
  if (motion.matches) return;
  const t = cap(y / h);
  if (t !== lastHeroProgress) {
    hero.style.setProperty('--progress', t);
    hero.style.setProperty('--fade', cap(1 - t * 2.2));
    lastHeroProgress = t;
  }
}
let lastHeroProgress;
function requestFrame() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(() => { if (queued) frame(); });
  }
}
window.addEventListener('scroll', () => {
  // Track the villa immediately, except when scrolling through a resize.
  // Media queries must finish moving the gazebo before we measure the seam.
  if (lastViewport?.width !== window.innerWidth) requestFrame();
  else frame();
}, {passive: true});
window.addEventListener('resize', requestFrame);
systemMotion.addEventListener('change', syncMotion);
syncMotion();
resumeOrder();
window.addEventListener('popstate', resumeOrder);
window.addEventListener('hashchange', rememberOrder);
window.addEventListener('pageshow', frame);
window.addEventListener('load', frame);
