'use strict';

const lightbox = $('#lightbox');
let galleryVilla;

(() => {
  const large = $('.gallery-screen img', lightbox);
  const ease = 'cubic-bezier(.65,.02,.16,1)';
  const turns = new Map();
  let flight, opener, closing = false;

  function mark(strip, animate = false) {
    const button = $('[aria-pressed="true"]', strip);
    if (!button || !button.offsetWidth) return;
    strip.classList.toggle('tracking', animate);
    strip.style.setProperty('--thumb-x', button.offsetLeft + 'px');
    strip.style.setProperty('--thumb-y', button.offsetTop + 'px');
    strip.style.setProperty('--thumb-w', button.offsetWidth + 'px');
    strip.style.setProperty('--thumb-h', button.offsetHeight + 'px');
  }
  const sizes = new ResizeObserver(entries => entries.forEach(({target}) => mark(target)));
  $$('.thumbs').forEach(strip => sizes.observe(strip));

  function label(container, index, caption, direction) {
    const strip = $('.thumbs', container);
    $$('button', strip).forEach((btn,i) => btn.setAttribute('aria-pressed', String(i === index)));
    if (strip.contains(document.activeElement)) {
      $('[aria-pressed="true"]', strip).focus({preventScroll:true});
    }
    mark(strip, !!direction);
    const text = $('.view-caption, .gallery-foot p', container);
    text.textContent = caption;
    if (direction && !motion.matches) {
      text.animate([
        {opacity: 0, transform: 'translateX(' + direction * 13 + 'px)'},
        {opacity: 1, transform: 'none'}
      ], {duration: 440, easing: 'ease-out'});
    }
  }

  // Match the responsive candidate the browser will use. Do not download all
  // three galleries on entry, or compete with a data-saving connection.
  function warm(v, full) {
    if (navigator.connection?.saveData) return;
    for (const offset of [-1, 1]) {
      const [src] = v.photos[(photoIndex.get(v) + offset + v.photos.length) % v.photos.length];
      const next = new Image();
      next.fetchPriority = 'low';
      if (!full && matchMedia('(max-aspect-ratio:3/4)').matches) next.src = portrait(src);
      else {
        next.sizes = full ? '100vw' : sceneSizes;
        next.srcset = sources(src);
      }
    }
  }
  const approaching = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      warm(villas[panels.indexOf(target)], false);
      approaching.unobserve(target);
    }
  }, {threshold: .35});
  panels.forEach(panel => approaching.observe(panel));

  function stopTurn(img) {
    const turn = turns.get(img);
    if (!turn) return;
    turn.mask?.cancel();
    turn.layer.remove();
    turns.delete(img);
  }

  function setPhoto(img, src, alt, direction) {
    const stage = img !== large;
    // Keep one decoded frame over the changing source, even across a burst
    // of clicks. Only the last request may start or finish a reveal.
    let turn = turns.get(img);
    if (!direction || motion.matches || turn?.mask) {
      stopTurn(img);
      turn = null;
    }
    if (direction && !motion.matches && !turn && img.currentSrc && img.naturalWidth) {
      const layer = document.createElement('span');
      layer.className = 'photo-outgoing';
      layer.style.backgroundImage = 'url("' + img.currentSrc + '")';
      img.after(layer);
      turn = {layer};
    }
    if (stage) img.previousElementSibling.srcset = portrait(src);
    img.srcset = sources(src);
    img.src = 'assets/' + src;
    img.alt = alt;
    if (!turn) return;
    const request = {layer: turn.layer};
    turns.set(img, request);
    img.decode().then(() => {
      if (turns.get(img) !== request) return;
      request.mask = request.layer.animate([
        {clipPath: 'inset(0% 0% 0% 0%)'},
        {clipPath: direction > 0 ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 100%)'}
      ], {duration: 700, easing: ease, fill: 'forwards'});
      request.mask.onfinish = () => {
        if (turns.get(img) === request) stopTurn(img);
      };
    }).catch(() => {
      if (turns.get(img) === request) stopTurn(img);
    });
  }

  function select(v, index, direction) {
    if (closing) return;
    const current = (index + v.photos.length) % v.photos.length;
    if (current === photoIndex.get(v)) return;
    const stage = $('#' + v.slug);
    const full = lightbox.open && galleryVilla === v;
    const [src, alt] = v.photos[current];
    photoIndex.set(v, current);
    setPhoto($('.scene-image', stage), src, alt, full ? 0 : direction);
    label(stage, current, alt, full ? 0 : direction);
    if (full) {
      settle();
      setPhoto(large, src, alt, direction);
      label(lightbox, current, alt, direction);
    }
    warm(v, full);
    document.dispatchEvent(new CustomEvent('villa-photo', {detail:{villa:v, index:current}}));
  }

  // The full frame and the scene use different fits. Project the full
  // photograph onto the exact cover crop, including the scene's scroll zoom.
  function sharedFrame() {
    const img = $('.scene-image', opener.closest('.scene'));
    const scene = img.closest('.scene').getBoundingClientRect();
    const cover = img.getBoundingClientRect();
    const target = large.getBoundingClientRect();
    const ratio = large.naturalWidth / large.naturalHeight;
    const h = Math.min(target.height, target.width / ratio);
    const portraitCrop = img.currentSrc.includes('/portrait/');
    const height = Math.max(cover.height, cover.width / (portraitCrop ? 2/3 : ratio));
    const scale = height / h;
    const offset = portraitCrop && img.currentSrc.endsWith('/hero.webp') ? .07 * (height * 2/3 - height * ratio) : 0;
    const x = cover.left + cover.width / 2 - target.width * scale / 2 + offset;
    const y = cover.top + cover.height / 2 - target.height * scale / 2;
    const clip = [scene.top - y, x + target.width * scale - scene.right,
      y + target.height * scale - scene.bottom, scene.left - x].map(n => Math.max(n / scale, 0) + 'px');
    return {
      transform: 'translate(' + (x - target.left) + 'px,' + (y - target.top) + 'px) scale(' + scale + ')',
      clipPath: 'inset(' + clip.join(' ') + ')'
    };
  }

  function settle() {
    flight?.cancel();
    flight = null;
    lightbox.classList.remove('is-loading');
    lightbox.classList.toggle('is-ready', lightbox.open && !closing);
    if (closing) {
      closing = false;
      lightbox.close();
      opener.focus({preventScroll:true});
    }
  }

  function transition() {
    lightbox.classList.remove('is-loading');
    lightbox.classList.toggle('is-ready', !closing);
    if (!large.naturalWidth || motion.matches) return settle();
    if (closing && flight) return flight.reverse();
    flight = large.animate([
      {...sharedFrame(), opacity: 0},
      {opacity: 1, offset: .15},
      {transform: 'none', clipPath: 'inset(0px)', opacity: 1}
    ], {
      duration: 630, easing: ease, direction: closing ? 'reverse' : 'normal', fill: 'both'
    });
    flight.onfinish = settle;
  }

  async function openGallery(v, button) {
    galleryVilla = v;
    opener = button;
    const current = photoIndex.get(v);
    stopTurn($('.scene-image', button.closest('.scene')));
    $('.thumbs', lightbox).innerHTML = thumbnails(v);
    $('#gallery-title').textContent = v.name + ' · ' + v.code;
    lightbox.dataset.villa = v.slug;
    lightbox.classList.add('is-loading');
    lightbox.showModal();
    const [src, alt] = v.photos[current];
    setPhoto(large, src, alt, 0);
    label(lightbox, current, alt, 0);
    try { await large.decode(); } catch { /* The browser may reselect srcset on rotation. */ }
    if (!lightbox.open || !lightbox.classList.contains('is-loading') || v !== galleryVilla) return;
    transition();
    warm(v, true);
  }
  function closeGallery() {
    if (closing || !lightbox.open) return;
    closing = true;
    stopTurn(large);
    if (lightbox.classList.contains('is-loading') || !large.complete) settle();
    else transition();
  }

  function move(v, step) { select(v, photoIndex.get(v) + step, step); }
  function controls(container, currentVilla) {
    container.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const v = currentVilla();
      if (btn.matches('[data-index]')) {
        const index = Number(btn.dataset.index);
        select(v, index, Math.sign(index - photoIndex.get(v)));
      }
      if (btn.matches('.expand')) openGallery(v, btn);
    });
    swipe(container, step => move(currentVilla(), step));
    const surface = $('.scene', container) || container;
    let drag;
    surface.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || e.button || !e.isPrimary ||
          e.target.closest('button, a, p, h2, .thumbs, .villa-price')) return;
      e.preventDefault();
      drag = {x:e.clientX, y:e.clientY, id:e.pointerId};
      surface.setPointerCapture(e.pointerId);
      surface.classList.add('is-dragging');
    });
    surface.addEventListener('pointerup', e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > Math.max(38, Math.abs(e.clientY - drag.y) * 1.5)) move(currentVilla(), dx < 0 ? 1 : -1);
    });
    surface.addEventListener('lostpointercapture', () => {
      drag = null;
      surface.classList.remove('is-dragging');
    });
  }
  panels.forEach((panel,i) => controls(panel, () => villas[i]));
  controls(lightbox, () => galleryVilla);
  document.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey ||
        e.target.closest('input,select,textarea,#villa-trigger,#receipt,header,[role="listbox"]')) return;
    const step = e.key === 'ArrowLeft' ? -1 : 1;
    if (lightbox.open) move(galleryVilla, step);
    else if (active) move(active, step);
    else if (window.scrollY < hero.offsetHeight / 2) changeCover(step);
    else return;
    e.preventDefault();
  });
  lightbox.addEventListener('cancel', e => { e.preventDefault(); closeGallery(); });
  $$('dialog').forEach(dialog => {
    const close = dialog === lightbox ? closeGallery : () => dialog.close();
    $('.close', dialog).addEventListener('click', close);
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) close();
    });
  });
  function stopMotion() {
    if (flight) settle();
    turns.forEach((_, img) => stopTurn(img));
  }
  window.addEventListener('resize', stopMotion);
  new MutationObserver(stopMotion).observe(document.documentElement, {attributeFilter:['data-still']});
})();
