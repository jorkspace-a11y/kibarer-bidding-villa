(() => {
  'use strict';
  const comparison = document.querySelector('#comparison');
  const table = comparison.querySelector('table');
  const questions = document.querySelectorAll('#faq details');

  // Stagger only the siblings entering together. A single row never has to wait.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      const counts = new Map();
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (motion.matches || target.matches(':focus-within')) continue;
        const group = target.parentElement;
        const index = counts.get(group) || 0;
        target.style.setProperty('--delay', Math.min(index * 55, 220) + 'ms');
        target.classList.add('editorial-in');
        counts.set(group, index + 1);
      }
    }, {rootMargin: '0px 0px -24px'});
    document.querySelectorAll('#compare .intro, #comparison thead, #comparison tbody tr, ' +
      '#process h2, #process li, #faq h2, #faq details').forEach(el => observer.observe(el));
  }

  [...table.tHead.rows[0].cells].slice(1).forEach((cell, index) => {
    cell.style.setProperty('--delay', index * 90 + 'ms');
    const picture = cell.querySelector('.picture');
    picture.addEventListener('pointermove', event => {
      if (motion.matches || event.pointerType !== 'mouse') return;
      const rect = picture.getBoundingClientRect();
      picture.style.setProperty('--pan-x', (0.5 - (event.clientX - rect.left) / rect.width) * 5 + '%');
      picture.style.setProperty('--pan-y', (0.5 - (event.clientY - rect.top) / rect.height) * 5 + '%');
    });
    picture.addEventListener('pointerleave', () => {
      picture.style.removeProperty('--pan-x');
      picture.style.removeProperty('--pan-y');
    });
  });

  // Back-tabbing from the right can put a link behind the frozen row labels.
  comparison.addEventListener('focusin', event => {
    const cell = event.target.closest('td, th');
    if (!cell || comparison.scrollWidth <= comparison.clientWidth) return;
    const left = cell.parentElement.cells[0].getBoundingClientRect().right;
    const right = comparison.getBoundingClientRect().right;
    const bounds = cell.getBoundingClientRect();
    comparison.scrollLeft += Math.min(0, bounds.left - left) + Math.max(0, bounds.right - right);
  });

  // Native details keeps keyboard activation and semantics. Animate the answer
  // itself, measuring its natural height again if the user reverses mid-flight.
  const running = new Map();
  for (const details of questions) {
    const answer = details.querySelector('p');
    const summary = details.querySelector('summary');
    if (!answer.animate) continue;
    summary.addEventListener('click', event => {
      if (motion.matches || event.defaultPrevented) return;
      event.preventDefault();
      const opening = !details.open || details.classList.contains('closing');
      const start = details.open ? answer.getBoundingClientRect().height : 0;
      const gap = details.open ? getComputedStyle(answer).marginBottom : '0px';
      running.get(details)?.cancel();
      details.open = true;
      details.classList.toggle('closing', !opening);
      const end = opening ? answer.getBoundingClientRect().height : 0;
      const animation = answer.animate([
        {height: start + 'px', marginBottom: gap},
        {height: end + 'px', marginBottom: opening ? getComputedStyle(answer).marginBottom : '0px'}
      ], {duration: opening ? 390 : 280, easing: 'cubic-bezier(.24,.72,.2,1)', fill: 'both'});
      running.set(details, animation);
      animation.onfinish = () => {
        if (running.get(details) !== animation) return;
        details.open = opening;
        details.classList.remove('closing');
        running.delete(details);
        animation.cancel();
      };
    });
  }
  new MutationObserver(() => {
    if (!motion.matches) return;
    running.forEach(animation => animation.finish());
    document.querySelectorAll('.editorial-in').forEach(el => el.classList.remove('editorial-in'));
  }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-still']});
})();
