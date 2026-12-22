"""Check navigation, photography and local asset paths without sending offers."""
import os
from playwright.sync_api import expect, sync_playwright

SITE = 'http://127.0.0.1:' + str(int(os.getenv('VILLA_PORT', '5198'))) + '/'
VILLAS = ('ubud', 'ungasan', 'pejeng')


def check(browser, width, height):
    page = browser.new_page(viewport={'width': width, 'height': height},
                            reduced_motion='reduce', service_workers='block')
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)

    def intercept(route):
        request = route.request
        if request.method == 'GET' and request.url.startswith(SITE):
            route.continue_()
        else:
            errors.append(f'Blocked {request.method} outside the preview')
            route.abort()

    page.context.route('**/*', intercept)
    page.goto(SITE)
    expect(page.locator('h1')).to_have_text('Bid on a villa in Bali.')
    expect(page.locator('.stage')).to_have_count(len(VILLAS))
    page.evaluate('document.fonts.ready')
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
    assert not page.evaluate("""[...document.querySelectorAll('a[href^="#"]')]
        .filter(a => !document.getElementById(a.hash.slice(1))).map(a => a.hash)""")

    for i, slug in enumerate(VILLAS):
        page.locator('.villa-names button').nth(i).click()
        expect(page.locator('#explore')).to_have_js_property('hash', '#' + slug)
        page.locator('#explore').click()
        expect(page.locator('#villas > :first-child')).to_have_id(slug)
        page.locator(f'#{slug} .expand').click()
        expect(page.locator('#lightbox.is-ready')).to_be_visible()
        thumbs = page.locator('#lightbox .thumbs button')
        expect(thumbs).to_have_count(6)
        for photo in range(6):
            if photo:
                page.keyboard.press('ArrowRight')
            expect(thumbs.nth(photo)).to_have_attribute('aria-pressed', 'true')
            page.locator('#lightbox .gallery-screen img').evaluate('img => img.decode()')
        page.keyboard.press('Escape')
        expect(page.locator('#lightbox')).to_be_hidden()
        page.locator('header .brand').click()

    if width > 800:
        # Include sources a normal laptop might skip, especially portrait and 4K.
        urls = page.evaluate("""() => {
          const paths = new Set();
          function add(set) {
            for (const part of set.split(',')) {
              const file = part.trim().split(/\\s+/)[0];
              if (file) paths.add(file);
            }
          }
          for (const el of document.querySelectorAll('[src], [srcset]')) {
            if (el.getAttribute('src')) paths.add(el.getAttribute('src'));
            if (el.srcset) add(el.srcset);
          }
          for (const v of villas) for (const [file] of v.photos) {
            paths.add('assets/photos/' + file);
            add(sources(file));
            add(portrait(file));
          }
          return [...paths];
        }""")
        for url in urls:
            assert url.startswith(('assets/', 'scripts/')), url
            response = page.request.head(SITE + url, max_redirects=0)
            assert response.ok, (url, response.status)
    assert not errors, errors
    print(f'{width} × {height} passed')
    page.context.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        with pw.chromium.launch(channel='chrome') as browser:
            check(browser, 1440, 900)
            check(browser, 390, 844)
