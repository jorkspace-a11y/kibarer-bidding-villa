'use strict';

const villas = [
  {
    slug: 'ubud', name: 'Ubud', code: 'VL2941', beds: 4, baths: 5, askingIdr: 6_432_303_338,
    openingIdr: [6_160_000_000, 6_300_000_000],
    land: '484', building: '231', tenure: 'Leasehold', term: '24 years',
    copy: 'A furnished Ubud villa with the same bedroom count and lease term lists for Rp 2.16 billion more and offers an extra 193 m². On this smaller home, we’d keep Rp 132–272 million in reserve for a counteroffer.',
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
    copy: 'At asking, each lease year costs about Rp 116 million, versus Rp 173 million for a newer, smaller villa in East Ungasan. We’d open near the top of this range unless the inspection identifies costly repairs to this 2012 home.',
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
    copy: 'The seller asks Rp 637 million more than another Ubud freehold with the same land area. We’d offer a quarter to half that premium for the extra bedroom and 86 m² of floor space until you verify what this villa earns on its own.',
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
const portrait = file => 'assets/portrait/' + photoFile(file);
const sources = file => {
  const webp = photoFile(file);
  const source = file === webp ? webp : 'full/' + webp;
  return `assets/${source} 2048w, assets/4k/${webp}?v=2 3840w`;
};
// A cover must fill the screen height as well as its width. Use the widest
// shot in this set for the height calculation. The gallery shows full frames.
const sceneSizes = '(max-aspect-ratio: 177/100) 177vh, 100vw';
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
const bidLink = v => `<a class="button" data-bid="${v.code}" href="#offer" aria-label="Place a bid on ${v.name}">Place a bid ${icon('diagonal')}</a>`;
const listingLink = v => `<a class="text-link" href="${fullListing(v)}" target="_blank" rel="noopener noreferrer" aria-label="View full listing for ${v.name}">Full listing ${icon('diagonal')}</a>`;

function thumbnails(v) {
  return v.photos.map(([src, alt, thumb], i) =>
    `<button type="button" data-index="${i}" aria-label="View ${alt.toLowerCase()}" aria-pressed="${!i}"><img loading="lazy" src="assets/${thumb || src}" alt=""></button>`
  ).join('');
}

// All templated data comes from the static listing inventory. Form input is rendered as text.
$('#locations').innerHTML = villas.map(v =>
  `<a href="#${v.slug}"><img src="assets/${v.slug}.jpg" alt="">
    <span>${v.name}<small>${v.beds} bedrooms · ${v.tenure}</small></span>${icon('arrow')}</a>`
).join('');

$('#villas').innerHTML = villas.map((v,i) => `
  <section class="stage" id="${v.slug}" aria-labelledby="${v.slug}-heading">
    <div class="scene">
      <picture>
        <source media="(max-aspect-ratio: 3/4)" srcset="${portrait(v.photos[0][0])}">
        <img class="scene-image" fetchpriority="low" alt="${v.photos[0][1]}" src="assets/${v.photos[0][0]}" srcset="${sources(v.photos[0][0])}" sizes="${sceneSizes}">
      </picture>
      <div class="shade"></div>
      <div class="stage-top">
        <span class="eyebrow">${v.code}</span>
        <button type="button" class="expand" aria-label="Enlarge ${v.name} photos">${icon('expand')} View photos</button>
      </div>
      <div class="stage-info">
        <div class="place">
          <p class="eyebrow">${v.tenure}${v.term ? ' · ' + v.term : ''}</p>
          <h2 id="${v.slug}-heading">${v.name}</h2>
          <p class="facts">${v.beds} bedrooms &nbsp;·&nbsp; ${v.baths} bathrooms &nbsp;·&nbsp; ${v.land} m² land</p>
        </div>
        <div class="about">
          ${v.openingIdr ? `<div class="villa-price">Suggested opening bid <span>Rp ${v.rangeBillions} billion</span>
            <small>${v.belowAsk} below asking</small></div>` : ''}
          <div class="bid-context">
            ${v.openingIdr ? `<p>${v.copy}</p>` : ''}
            <div class="links">${bidLink(v)} ${listingLink(v)}</div>
          </div>
        </div>
      </div>
      <div class="photo-row">
        <div class="thumbs">${thumbnails(v)}</div>
        <p class="view-caption" aria-live="polite">${v.photos[0][1]}</p>
      </div>
    </div>
  </section>`).join('');

const rows = [
  ['Opening bid', v => v.openingIdr ? `<span class="table-price">Rp <span>${v.rangeBillions}</span> billion</span>` : 'See listing'],
  ['Below asking', v => v.belowAsk || 'N/A'],
  ['Bedrooms', v => v.beds], ['Bathrooms', v => v.baths],
  ['Land', v => v.land + ' m²'], ['Building', v => v.building + ' m²'],
  ['Tenure', v => v.tenure + (v.term ? `<span class="term">${v.term}</span>` : '')]
];
$('#comparison').innerHTML = `<table>
  <caption class="sr-only">Villa specifications and listing links</caption>
  <thead><tr><td></td>${villas.map(v => `<th scope="col"><a href="#${v.slug}">
    <span class="picture"><img src="assets/${v.slug}.jpg" loading="lazy" alt=""></span>
    <span>${v.name} ${icon('diagonal')}</span><small>${v.code}</small></a></th>`).join('')}</tr></thead>
  <tbody>${rows.map(([label,read]) => `<tr><th scope="row">${label}</th>${villas.map(v => `<td>${read(v)}</td>`).join('')}</tr>`).join('')}</tbody>
  <tfoot><tr><td></td>${villas.map(v => `<td>${bidLink(v)}${listingLink(v)}</td>`).join('')}</tr></tfoot>
</table>`;

const header = $('#header');
const menu = $('#menu');
const picker = $('#picker');
const locations = $('#locations');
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
  if (e.target.closest('main,footer') && e.target.matches(':focus-visible')) {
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
  for (const button of motionButtons) {
    button.textContent = motion.matches ? 'Enable motion' : 'Reduce motion';
  }
  $('#motion-top').hidden = !systemMotion.matches && !motion.matches;
  requestFrame();
}
function toggleMotion(event) {
  const button = event.currentTarget;
  const before = button.getBoundingClientRect().top;
  root.dataset.motion = motion.matches ? 'full' : 'reduced';
  try { localStorage.setItem('villa-motion', root.dataset.motion); } catch {}
  syncMotion();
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

function changeCover(delta) {
  featured = (featured + delta + villas.length) % villas.length;
  const v = villas[featured];
  covers.forEach((el, i) => {
    el.classList.toggle('current', i === featured);
    el.setAttribute('aria-hidden', String(i !== featured));
  });
  $$('.villa-names button').forEach((button,i) => button.setAttribute('aria-pressed', String(i === featured)));
  $('#explore').textContent = 'Explore ' + v.name;
  $('#explore').hash = v.slug;
  // Scrolling and the explore link both take the visitor to the chosen villa first.
  villas.forEach((_,i) => $('#villas').append(panels[(i + featured) % villas.length]));
  frame();
}
$$('.villa-names button').forEach((button,i) => {
  button.addEventListener('click', () => changeCover(i - featured));
});
swipe(hero, changeCover);

const lightbox = $('#lightbox');
let galleryVilla;
function updatePhoto(v, index) {
  const current = (index + v.photos.length) % v.photos.length;
  photoIndex.set(v, current);
  const [src, alt] = v.photos[current];
  const stage = $('#' + v.slug);
  const img = $('.scene-image', stage);
  const path = 'assets/' + src;
  if (path !== img.getAttribute('src')) {
    img.previousElementSibling.srcset = portrait(src);
    img.srcset = sources(src);
    img.src = path;
    img.alt = alt;
    if (!motion.matches) img.animate([{opacity: .55}, {opacity: 1}], {duration: 350});
  }
  $('.view-caption', stage).textContent = alt;
  const mark = root => $$('.thumbs button', root).forEach((btn,i) => btn.setAttribute('aria-pressed', String(i === current)));
  mark(stage);
  if (lightbox.open && v === galleryVilla) {
    const large = $('.gallery-screen img');
    large.srcset = sources(src);
    large.src = path;
    large.alt = alt;
    $('.gallery-foot p').textContent = alt;
    mark(lightbox);
  }
}
function movePhoto(v, step) { updatePhoto(v, photoIndex.get(v) + step); }
function galleryControls(root, currentVilla) {
  root.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const v = currentVilla();
    if (btn.matches('[data-index]')) updatePhoto(v, Number(btn.dataset.index));
    if (btn.matches('.expand')) {
      galleryVilla = v;
      $('.thumbs', lightbox).innerHTML = thumbnails(v);
      $('#gallery-title').textContent = v.name + ' · ' + v.code;
      lightbox.showModal();
      updatePhoto(v, photoIndex.get(v));
    }
  });
  swipe(root, step => movePhoto(currentVilla(), step));
}
panels.forEach((panel,i) => galleryControls(panel, () => villas[i]));
galleryControls(lightbox, () => galleryVilla);
document.addEventListener('keydown', e => {
  if (!['ArrowLeft','ArrowRight'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey ||
      e.target.closest('input,select,textarea,#receipt,header')) return;
  const step = e.key === 'ArrowLeft' ? -1 : 1;
  if (lightbox.open) movePhoto(galleryVilla, step);
  else if (active) movePhoto(active, step);
  else if (window.scrollY < hero.offsetHeight / 2) changeCover(step);
  else return;
  e.preventDefault();
});
$$('dialog').forEach(dialog => {
  $('.close', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });
});

// Natural scrolling drives the camera push and the title. Sections remain ordinary anchors.
const cap = n => Math.max(0, Math.min(1, n));
let queued = false;
let lastViewport;
// A rotated screen changes the heights of all the chapters before this one.
// Hold the current villa in place without reacting to the phone keyboard or URL bar.
function preserveChapter(h) {
  const width = window.innerWidth;
  if (lastViewport && width !== lastViewport.width && (width > h) !== lastViewport.wide) {
    const stage = lightbox.open ? $('#' + galleryVilla.slug) : lastViewport.stage;
    if (stage) {
      const offset = lightbox.open ? 0 : Math.max(-.38, Math.min(.38, lastViewport.offset));
      const top = window.scrollY + stage.getBoundingClientRect().top;
      window.scrollTo({top: top + offset * h, behavior: 'instant'});
    }
  }
}
function frame() {
  queued = false;
  const h = hero.offsetHeight;
  preserveChapter(h);
  const y = Math.max(0, -$('#top').getBoundingClientRect().top);
  const rects = panels.map(el => el.getBoundingClientRect());
  const i = rects.findIndex(r => r.top <= h * .48 && r.bottom > h * .48);
  active = villas[i] || null;
  lastViewport = {
    width: window.innerWidth, wide: window.innerWidth > h,
    stage: panels[i], offset: i < 0 ? 0 : -rects[i].top / h
  };
  header.classList.toggle('solid', window.scrollY > h * .65);
  $('.hero-base').style.visibility = !motion.matches && y > h * .46 ? 'hidden' : '';
  if (motion.matches) return;
  const t = cap(y / h);
  hero.style.setProperty('--progress', t);
  hero.style.setProperty('--fade', cap(1 - t * 2.2));
}
function requestFrame() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(frame);
  }
}
window.addEventListener('scroll', requestFrame, {passive: true});
window.addEventListener('resize', requestFrame);
systemMotion.addEventListener('change', syncMotion);
syncMotion();
window.addEventListener('pageshow', frame);
window.addEventListener('load', frame);
frame();
