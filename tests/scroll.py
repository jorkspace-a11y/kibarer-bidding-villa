"""Exercise the villa boundaries on loopback. Run python tests/scroll.py [chrome|webkit]."""
import os
import sys
from playwright.sync_api import sync_playwright

SITE = 'http://127.0.0.1:' + str(int(os.getenv('VILLA_PORT', '5198'))) + '/'
VILLAS = ('ubud', 'ungasan', 'pejeng')

# Change direction before settling, including whole-villa jumps. Sample in
# animation callbacks so a stale selection has a chance to show up.
TRAVERSE = """async () => {
  const rect = e => e.getBoundingClientRect();
  const tick = () => new Promise(resolve => requestAnimationFrame(resolve));
  const stages = [...document.querySelectorAll('.stage')];
  const h = innerHeight;
  const top = el => rect(el).top + scrollY;
  const stops = stages.map(top);
  const errors = new Set();
  // WebKit can anchor to a moving photograph and shift the document after
  // scrollTo. Verify the exclusion even on frames that escape that race.
  if (CSS.supports('overflow-anchor: none')) {
    for (const stage of stages) {
      let node = stage.querySelector('.scene-image');
      while (node && getComputedStyle(node).overflowAnchor !== 'none') node = node.parentElement;
      if (!node) errors.add('animated photograph is a scroll anchor at ' + stage.id);
    }
  }
  let peakError = 0;
  window.adjustments = 0;
  for (const i of [0, 1, 2, 1, 0, 2, 0]) {
    for (const ratio of [.52, .47, .57, 0, -.20]) {
      const target = stops[i] - ratio * h;
      scrollTo({top: target, behavior: 'instant'});
      const immediate = scrollY;
      await tick();
      const delta = Math.abs(scrollY - target);
      peakError = Math.max(peakError, delta);
      if (delta > 1.5) errors.add(JSON.stringify({
        villa: stages[i].id, ratio, target, immediate, actual: scrollY,
        originalTop: stops[i], currentTop: top(stages[i]), corrections: window.adjustments
      }));
      const current = stages.find(s => rect(s).top <= h*.48 && rect(s).bottom > h*.48);
      if (current?.id !== active?.slug) errors.add('stale villa selection');
      let previous = rect(document.getElementById('top')).bottom;
      for (const stage of stages) {
        const scene = rect(stage.querySelector('.scene'));
        const info = rect(stage.querySelector('.about'));
        if (Math.abs(scene.top - previous) > 1 || Math.abs(scene.bottom - info.top) > 1)
          errors.add('seam at ' + stage.id);
        previous = info.bottom;
        if (scene.bottom <= 0 || scene.top >= h) continue;
        const img = stage.querySelector('.scene-image');
        const r = rect(img);
        const mask = rect(stage.querySelector('.exposure'));
        if (r.top > mask.top + 1 || r.bottom < mask.bottom - 1 ||
            r.left > mask.left + 1 || r.right < mask.right - 1)
          errors.add('image coverage at ' + stage.id);
        if (!img.currentSrc.includes(stage.id)) errors.add('wrong image at ' + stage.id);
      }
    }
  }
  if (window.adjustments) errors.add('script changed native scrolling');
  return {errors:[...errors], peakError};
}"""


def run(browser):
    page = browser.new_page(viewport={'width': 1366, 'height': 768},
                            reduced_motion='no-preference', service_workers='block')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script("""
        const original = window.scrollBy;
        window.adjustments = 0;
        window.scrollBy = (...args) => { window.adjustments++; original(...args); };
        window.open = () => null;
    """)
    page.goto(SITE)
    page.evaluate('document.fonts.ready')
    # Scrolling a lazy image into view schedules the network request.
    # Firefox can reject decode() until that request exists.
    for slug in VILLAS:
        selector = f'#{slug} .scene-image'
        image = page.locator(selector)
        image.evaluate("img => img.scrollIntoView({behavior:'instant', block:'center'})")
        page.wait_for_function("""selector => {
            const image = document.querySelector(selector);
            return image.currentSrc && image.complete;
        }""", arg=selector, timeout=15000)
        src, width = image.evaluate('img => [img.currentSrc, img.naturalWidth]')
        assert width > 0, f'Broken image for {slug}: {src}'
        image.evaluate('img => img.decode()')
        print(slug, 'loaded and decoded', src, flush=True)
    for i, slug in enumerate(VILLAS):
        page.evaluate("scrollTo({top:0,behavior:'instant'})")
        page.locator('.villa-names button').nth(i).click()
        assert page.locator('#villas > :first-child').get_attribute('id') == slug
        result = page.evaluate(TRAVERSE)
        print(slug, 'first, largest scroll offset error', round(result['peakError'], 3), 'px', flush=True)
        assert not result['errors'], (slug, result['errors'])

    def resize(w, h):
        page.set_viewport_size({'width': w, 'height': h})
        page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")

    def edge():
        return page.locator('#pejeng').evaluate('e => e.getBoundingClientRect().top / innerHeight')

    page.evaluate("scrollTo({top:0,behavior:'instant'})")
    page.locator('.villa-names button').first.click()
    for w, h in [(690, 390), (390, 844), (1366, 768)]:
        resize(w, h)
        page.locator('#pejeng').evaluate("""e => scrollTo({
            top:scrollY + e.getBoundingClientRect().top - innerHeight / 2, behavior:'instant'
        })""")
        page.wait_for_function("active?.slug === 'ungasan'")
        before = edge()
        # Exercise scrolling in the same event loop turn as a breakpoint
        # change. The Ungasan gazebo moves between the photo and price panel.
        page.evaluate("""window.addEventListener('resize', () => {
            scrollTo({top:scrollY + 1, behavior:'instant'});
        }, {once:true})""")
        resize(h, w)
        assert abs(edge() - before) * w < 3, (w, h, before, edge())
        resize(w, h)
        assert abs(edge() - before) * h < 4, (w, h, before, edge())
        page.evaluate('window.adjustments = 0')
        resize(w, h - 60)
        assert not page.evaluate('window.adjustments'), 'Height-only resize forced scrolling'

    page.emulate_media(reduced_motion='reduce')
    resize(1366, 768)
    page.evaluate("location.hash='pejeng'")
    page.wait_for_function("active?.slug === 'pejeng'")
    page.locator('header .brand').click()
    page.locator('.villa-names button').last.click()
    page.go_back()
    page.wait_for_function("active?.slug === 'pejeng'")
    assert abs(edge()) * 768 < 3, 'Back restored the wrong property offset'
    assert not errors, errors
    page.context.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        for name in sys.argv[1:] or ['chrome']:
            if name not in ('chrome', 'webkit', 'firefox', 'msedge'):
                raise SystemExit('Choose chrome, webkit, firefox or msedge')
            launch = (pw.chromium.launch(channel=name) if name in ('chrome', 'msedge')
                      else getattr(pw, name).launch())
            with launch as browser:
                run(browser)
                print(name, 'passed villa order, rapid reversal, rotation, height-only resize and Back')
