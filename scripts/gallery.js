'use strict';

const lightbox = $('#lightbox');
let galleryVilla;

(() => {
  const large = $('.gallery-screen img', lightbox);
  const ease = 'cubic-bezier(.65,.02,.16,1)';
  const turns = new Map();
  let flight, opener, returnTarget, closing = false;

  const screen = $('.gallery-screen', lightbox);
  const closeButton = $('.close', lightbox);
  large.decoding = 'async';
  large.fetchPriority = 'high';
  closeButton.autofocus = true;
  const zoomButton = document.createElement('button');
  zoomButton.type = 'button';
  zoomButton.className = 'gallery-zoom';
  zoomButton.textContent = 'Zoom in';
  zoomButton.setAttribute('aria-keyshortcuts', 'Plus Minus 0');
  const zoomHelp = document.createElement('span');
  zoomHelp.id = 'zoom-help';
  zoomHelp.className = 'sr-only';
  zoomHelp.textContent = 'Press plus to enlarge, then drag or use the arrow keys to pan. Press minus or zero to fit.';
  zoomButton.setAttribute('aria-describedby', zoomHelp.id);
  closeButton.before(zoomButton, zoomHelp);

  // Pan the fitted photograph, excluding any letterboxing from its bounds.
  // The shared-element flight needs the untransformed image box at both ends.
  let zoom, zoomMotion, lastTap, lastPointer;
  // Size the fitted image, excluding the letterbox. Before decoding, use the
  // widest frame in this set. At 2× use the selected photo's own proportions.
  function frameSizes(scale = 1) {
    const ratio = scale === 1 ? 1.77 : large.naturalWidth / large.naturalHeight;
    return Math.ceil(Math.min(screen.clientWidth, screen.clientHeight * ratio) * scale) + 'px';
  }
  function panTo(x, y) {
    zoom.x = Math.max(-zoom.limitX, Math.min(zoom.limitX, x));
    zoom.y = Math.max(-zoom.limitY, Math.min(zoom.limitY, y));
    large.style.transform = 'translate(' + (zoom.x - zoom.cx) + 'px,' + (zoom.y - zoom.cy) + 'px) scale(2)';
  }
  function fitPhoto() {
    zoomMotion?.cancel();
    zoomMotion = zoom = lastTap = null;
    large.style.transform = '';
    screen.classList.remove('enlarged');
    zoomButton.textContent = 'Zoom in';
  }
  function setZoom(enlarge, point) {
    if (closing || !lightbox.open || !lightbox.classList.contains('is-ready') ||
        !large.naturalWidth || !!zoom === enlarge) return;
    cancelPreview();
    if (flight) settle();
    stopTurn(large);
    const from = getComputedStyle(large).transform;
    fitPhoto();
    if (enlarge) {
      const box = screen.getBoundingClientRect();
      const fit = Math.min(box.width / large.naturalWidth, box.height / large.naturalHeight);
      zoom = {
        cx:box.width / 2, cy:box.height / 2,
        limitX:Math.max(0, large.naturalWidth * fit - box.width / 2),
        limitY:Math.max(0, large.naturalHeight * fit - box.height / 2)
      };
      screen.classList.add('enlarged');
      zoomButton.textContent = 'Zoom out';
      large.sizes = frameSizes(2);
      panTo(point ? box.left + zoom.cx - point.clientX : 0, point ? box.top + zoom.cy - point.clientY : 0);
    }
    if (motion.matches) return;
    screen.classList.add('enlarged');
    zoomMotion = large.animate([{transform:from}, {transform:large.style.transform || 'none'}],
      {duration:enlarge ? 340 : 240, easing:'cubic-bezier(.22,.7,.2,1)'});
    zoomMotion.onfinish = e => {
      if (e.target !== zoomMotion) return;
      zoomMotion = null;
      if (!zoom) screen.classList.remove('enlarged');
    };
  }
  zoomButton.addEventListener('click', () => setZoom(!zoom));
  screen.addEventListener('dblclick', e => {
    if (lastPointer !== 'touch') setZoom(!zoom, e);
  });

  function mark(strip, animate = false) {
    const button = $('[aria-pressed="true"]', strip);
    if (!button) return;
    const {offsetLeft, offsetWidth} = button;
    if (!offsetWidth) return;
    strip.classList.toggle('tracking', animate);
    strip.style.setProperty('--thumb-x', offsetLeft + 'px');
    strip.style.setProperty('--thumb-w', offsetWidth + 'px');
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

  // Resolve the same candidate for a hover preview and the committed frame.
  function candidate(file, full) {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = 'low';
    const vertical = !full && matchMedia('(max-aspect-ratio:3/4)').matches;
    image.sizes = full ? frameSizes() : vertical ? portraitSizes : sceneSizes;
    image.srcset = vertical ? portrait(file) : sources(file);
    return image;
  }
  const constrained = () => navigator.connection?.saveData ||
      ['slow-2g', '2g'].includes(navigator.connection?.effectiveType);
  // Only warm one adjacent photograph after a deliberate selection. Passing
  // through a section and rapidly stepping through a strip cost no prefetches.
  let warmTimer;
  function warm(v, full, direction = 1) {
    clearTimeout(warmTimer);
    if (constrained()) return;
    warmTimer = setTimeout(() => {
      if (full !== lightbox.open || zoom || preview || document.hidden) return;
      const container = full ? screen : $('#' + v.slug + ' .scene');
      const rect = container.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= innerHeight) return;
      const index = (photoIndex.get(v) + direction + v.photos.length) % v.photos.length;
      candidate(v.photos[index][0], full);
    }, 540);
  }

  // Peeking never changes the active photograph, comparison or saved index.
  // The latest intent must still own the strip after the full image decodes.
  let preview;
  function cancelPreview() {
    if (!preview) return;
    const {timer, layer, caption, previous} = preview;
    preview = null;
    window.removeEventListener('scroll', cancelPreview);
    clearTimeout(timer);
    if (layer) {
      layer.remove();
      caption.textContent = previous;
      caption.setAttribute('aria-live', 'polite');
    }
  }
  function peek(container, v, button) {
    if (!button || preview?.button === button) return;
    const full = container === lightbox;
    if (closing || zoom || constrained() || button.getAttribute('aria-pressed') === 'true') return cancelPreview();
    if (preview && preview.container !== container) cancelPreview();
    const index = Number(button.dataset.index);
    const [src, alt] = v.photos[index];
    // Keep the previous preview visible when moving across adjacent buttons.
    // Crossing a narrow gap should never flash the original frame.
    const task = preview ??= {container};
    task.button = button;
    clearTimeout(task.timer);
    window.addEventListener('scroll', cancelPreview, {once:true, passive:true});
    task.timer = setTimeout(async () => {
      if (full !== lightbox.open || flight) return cancelPreview();
      const image = candidate(src, full);
      try { await image.decode(); } catch {
        if (preview === task && task.button === button) cancelPreview();
        return;
      }
      if (preview !== task || task.button !== button) return;
      const caption = $('.view-caption, .gallery-foot p', container);
      if (task.layer) {
        task.layer.getAnimations().forEach(animation => animation.cancel());
        task.layer.dataset.frame = src;
        task.layer.style.backgroundImage = 'url("' + image.currentSrc + '")';
        caption.textContent = alt;
        return;
      }
      const img = full ? large : $('.scene-image', container);
      const layer = task.layer = document.createElement('span');
      layer.className = 'photo-preview';
      layer.dataset.frame = src;
      layer.style.backgroundImage = 'url("' + image.currentSrc + '")';
      img.parentElement.append(layer);
      task.caption = caption;
      task.previous = caption.textContent;
      caption.setAttribute('aria-live', 'off');
      caption.textContent = alt;
      if (!motion.matches) {
        const from = index > photoIndex.get(v) ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)';
        layer.animate([{clipPath:from}, {clipPath:'inset(0)'}], {duration:340, easing:ease});
      }
    }, 175);
  }
  function bindPreview(container, currentVilla) {
    const strip = $('.thumbs', container);
    strip.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' && !e.buttons) peek(container, currentVilla(), e.target.closest('button'));
    });
    strip.addEventListener('pointerleave', cancelPreview);
    strip.addEventListener('focusin', e => {
      if (e.target.matches('button:focus-visible')) peek(container, currentVilla(), e.target);
    });
    strip.addEventListener('focusout', e => {
      if (!strip.contains(e.relatedTarget)) cancelPreview();
    });
  }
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
      layer.style.backgroundPosition = getComputedStyle(img).objectPosition;
      img.after(layer);
      turn = {layer};
    }
    if (stage) {
      const first = panels.indexOf(img.closest('.stage'));
      img.parentElement.style.backgroundImage = src === villas[first].photos[0][0] ? '' : 'none';
      img.previousElementSibling.srcset = portrait(src);
    } else img.sizes = frameSizes();
    img.srcset = sources(src);
    img.src = 'assets/photos/' + src;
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
    if (preview?.layer && Number(preview.button.dataset.index) === current) direction = 0;
    cancelPreview();
    if (current === photoIndex.get(v)) return;
    const stage = $('#' + v.slug);
    const full = lightbox.open && galleryVilla === v;
    const [src, alt] = v.photos[current];
    photoIndex.set(v, current);
    setPhoto($('.scene-image', stage), src, alt, full ? 0 : direction);
    label(stage, current, alt, full ? 0 : direction);
    if (full) {
      fitPhoto();
      settle();
      setPhoto(large, src, alt, direction);
      label(lightbox, current, alt, direction);
    }
    warm(v, full, direction || 1);
    document.dispatchEvent(new CustomEvent('villa-photo', {detail:{villa:v, index:current}}));
  }

  // The full frame and the scene use different fits. Project the full
  // photograph onto the exact cover crop, including the scene's scroll zoom.
  function sharedFrame() {
    const stageImage = $('.scene-image', opener.closest('.scene'));
    const exposure = stageImage.closest('.exposure').getBoundingClientRect();
    // A detail below the scene can be the only visible source. If both
    // are visible on return, follow the photo now selected in the scene.
    const fromDetail = returnTarget.matches('.companion') && returnTarget.getClientRects().length &&
      (!closing || exposure.bottom < $('#header').offsetHeight || exposure.top >= innerHeight);
    const img = fromDetail ? $('img', returnTarget) : stageImage;
    const scene = fromDetail ? returnTarget.getBoundingClientRect() : exposure;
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
      (returnTarget.getClientRects().length ? returnTarget : opener).focus({preventScroll:true});
      restoreGalleryPosition();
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

  async function openGallery(v, button, source = button) {
    cancelPreview();
    clearTimeout(warmTimer);
    fitPhoto();
    galleryVilla = v;
    opener = button;
    returnTarget = source;
    const current = photoIndex.get(v);
    stopTurn($('.scene-image', button.closest('.scene')));
    $('.thumbs', lightbox).innerHTML = thumbnails(v);
    $('#gallery-title').textContent = v.name + ' · ' + v.code;
    lightbox.dataset.villa = v.slug;
    lightbox.classList.add('is-loading');
    saveGalleryPosition(button.closest('.stage'));
    lightbox.showModal();
    const [src, alt] = v.photos[current];
    setPhoto(large, src, alt, 0);
    label(lightbox, current, alt, 0);
    try { await large.decode(); } catch { /* The browser may reselect srcset on rotation. */ }
    if (!lightbox.open || !lightbox.classList.contains('is-loading') || v !== galleryVilla) return;
    transition();
    warm(v, true);
  }
  async function closeGallery() {
    if (closing || !lightbox.open) return;
    cancelPreview();
    clearTimeout(warmTimer);
    if (zoom) setZoom(false);
    closing = true;
    if (zoomMotion) {
      try { await zoomMotion.finished; } catch { /* Resize or reduced motion stopped the zoom. */ }
    }
    fitPhoto();
    stopTurn(large);
    if (lightbox.classList.contains('is-loading') || !large.complete) settle();
    else transition();
  }

  function move(v, step) { select(v, photoIndex.get(v) + step, step); }
  function controls(container, currentVilla) {
    bindPreview(container, currentVilla);
    container.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const v = currentVilla();
      if (btn.matches('[data-index]')) {
        const index = Number(btn.dataset.index);
        if (btn.matches('.companion')) {
          select(v, index, 0);
          openGallery(v, $('.expand', container), btn);
          return;
        }
        select(v, index, Math.sign(index - photoIndex.get(v)));
      }
      if (btn.matches('.expand')) openGallery(v, btn);
    });
    const full = container === lightbox;
    swipe(container, step => {
      if (!full || !zoom) move(currentVilla(), step);
    });
    const surface = full ? screen : $('.scene', container);
    let drag;
    surface.addEventListener('pointerdown', e => {
      if (full) lastPointer = e.pointerType;
      if (!e.isPrimary) { drag = lastTap = null; return; }
      if ((!full && e.pointerType === 'touch') || e.button ||
          e.target.closest('button, a, p, h2, .thumbs, .villa-price')) return;
      if (e.pointerType !== 'touch') e.preventDefault();
      const panning = full && zoom;
      if (panning) zoomMotion?.finish();
      drag = {x:e.clientX, y:e.clientY, id:e.pointerId, panning, left:zoom?.x, top:zoom?.y, time:e.timeStamp};
      surface.setPointerCapture(e.pointerId);
      if (panning || e.pointerType !== 'touch') surface.classList.add('is-dragging');
    });
    surface.addEventListener('pointermove', e => {
      if (!zoom || drag?.id !== e.pointerId || drag.panning !== zoom) return;
      panTo(drag.left + e.clientX - drag.x, drag.top + e.clientY - drag.y);
    });
    surface.addEventListener('pointerup', e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (e.pointerType === 'touch') {
        if (e.timeStamp - drag.time > 300 || Math.hypot(dx,dy) > 9) lastTap = null;
        else if (lastTap && e.timeStamp - lastTap.timeStamp < 330 &&
                 Math.hypot(e.clientX - lastTap.clientX, e.clientY - lastTap.clientY) < 26) setZoom(!zoom, e);
        else lastTap = e;
      } else if (!drag.panning && Math.abs(dx) > Math.max(38, Math.abs(dy) * 1.5)) {
        move(currentVilla(), dx < 0 ? 1 : -1);
      }
    });
    surface.addEventListener('pointercancel', () => { lastTap = null; });
    surface.addEventListener('lostpointercapture', () => {
      drag = null;
      surface.classList.remove('is-dragging');
    });
  }
  panels.forEach((panel,i) => controls(panel, () => villas[i]));
  controls(lightbox, () => galleryVilla);
  document.addEventListener('keydown', e => {
    if (lightbox.open && !e.altKey && !e.metaKey && !e.ctrlKey) {
      if (['+', '=', '-', '0'].includes(e.key)) {
        e.preventDefault();
        setZoom(e.key === '+' || e.key === '=');
        return;
      }
      if (zoom && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
        e.preventDefault();
        zoomMotion?.finish();
        const dx = Number(e.key === 'ArrowLeft') - Number(e.key === 'ArrowRight');
        const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown');
        panTo(zoom.x + 64 * dx, zoom.y + 64 * dy);
        return;
      }
    }
    if (!['ArrowLeft','ArrowRight'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey ||
        e.target.closest('input,select,textarea,#villa-trigger,#receipt,header,[role="listbox"]')) return;
    const step = e.key === 'ArrowLeft' ? -1 : 1;
    if (lightbox.open) move(galleryVilla, step);
    else if (e.target.closest('.thumbs')) {
      move(villas[panels.indexOf(e.target.closest('.stage'))], step);
    } else if (active) move(active, step);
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
    cancelPreview();
    clearTimeout(warmTimer);
    if (zoom || zoomMotion) fitPhoto();
    if (flight) settle();
    if (lightbox.open && !closing) large.sizes = frameSizes();
    turns.forEach((_, img) => stopTurn(img));
  }
  window.addEventListener('resize', stopMotion);
  new MutationObserver(stopMotion).observe(document.documentElement, {attributeFilter:['data-still']});
})();
