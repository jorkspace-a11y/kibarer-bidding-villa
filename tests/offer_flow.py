"""Run against the local preview only: python tests/offer_flow.py [chrome|webkit].

No remote traffic. The browser's WhatsApp window is replaced by a recorder,
and the example backend is fulfilled entirely in Playwright's route handler.
"""
import asyncio
import os
import re
import sys
from dataclasses import dataclass
from urllib.parse import parse_qs, urlsplit
from uuid import UUID

from playwright.async_api import async_playwright, expect

SITE = 'http://127.0.0.1:' + str(int(os.getenv('VILLA_PORT', '5198'))) + '/'
MOCK = 'https://example.test/bids'
PHONE = '+12025550148'
NAME = 'QA Buyer & Partner'


def rupiah(number):
    return f'{number:,}'.replace(',', '.')


@dataclass(frozen=True)
class PriceCase:
    slug: str
    low: int
    high: int
    asking: int
    custom: int

    @property
    def short(self):
        return f'Rp {self.low / 1e9:.2f}–{self.high / 1e9:.2f} billion'

    @property
    def full(self):
        assert 0 < self.low < self.high < self.asking, self
        return f'Rp {rupiah(self.low)} – {rupiah(self.high)}'


# Keep these expected values independent of the site's pricing code. Exercise
# a custom bid below, inside and above the guide without changing the bid floor.
GUIDES = {
    'VL2941': PriceCase('ubud', 6_160_000_000, 6_300_000_000, 6_432_303_338, 921_900_000),
    'VL3187': PriceCase('ungasan', 1_220_000_000, 1_250_000_000, 1_277_523_409, 1_235_000_000),
    'VL3440': PriceCase('pejeng', 9_330_000_000, 9_490_000_000, 9_807_448_937, 9_600_000_000),
}


async def run(browser, configured):
    mobile = browser.browser_type.name == 'webkit'
    ctx = await browser.new_context(
        viewport={'width': 390, 'height': 844} if mobile else {'width': 1366, 'height': 768},
        is_mobile=mobile, has_touch=mobile, reduced_motion='reduce', service_workers='block')
    await ctx.add_init_script("""
        window.testOpened = [];
        window.open = (...args) => { window.testOpened.push(args); return null; };
    """)
    posts, failures = [], []
    received, release = asyncio.Event(), asyncio.Event()
    cors = {
        'access-control-allow-origin': SITE.rstrip('/'),
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type, idempotency-key, accept',
    }

    async def intercept(route):
        req = route.request
        if req.url.startswith(SITE) and req.method == 'GET':
            if req.resource_type == 'document' and configured:
                response = await route.fetch(max_redirects=0)
                html = await response.text()
                changed = html.replace('data-endpoint=""', f'data-endpoint="{MOCK}"', 1)
                if html == changed:
                    failures.append('Missing backend configuration attribute')
                await route.fulfill(response=response, body=changed)
            else:
                await route.continue_()
            return
        if configured and req.url == MOCK:
            if req.method == 'OPTIONS':
                await route.fulfill(status=204, headers=cors)
                return
            if req.method == 'POST':
                if 'application/json' not in req.headers.get('content-type', ''):
                    failures.append('Expected JSON')
                posts.append(req.post_data_json)
                attempt = len(posts)
                if attempt == 1:
                    received.set()
                    await asyncio.wait_for(release.wait(), 10)
                    await route.fulfill(status=503, json={'message': 'INTERNAL QA ERROR'}, headers=cors)
                elif attempt == 2:
                    await route.fulfill(status=200, json={'unrelated': 'OK'}, headers=cors)
                else:
                    await route.fulfill(status=201, headers=cors, json={
                        'status': 'received', 'bidId': 'KB-42', 'whatsappStatus': 'queued',
                    })
                return
        failures.append(f'Blocked {req.method} to {urlsplit(req.url).netloc}')
        await route.abort()

    await ctx.route('**/*', intercept)
    page = await ctx.new_page()
    page.set_default_timeout(9000)
    page.on('pageerror', lambda e: failures.append(str(e)))
    page.on('response', lambda r: failures.append(r.url) if r.status >= 400 and r.url != MOCK else None)
    try:
        await page.goto(SITE + '#offer', wait_until='domcontentloaded')
        form = page.locator('#bid-form')
        submit = form.locator('button[type=submit]')
        receipt = page.locator('#receipt')
        status = page.locator('#bid-status')
        villa, amount, name, phone, timeline = [form.locator('#' + id_) for id_ in
                                              ('villa', 'amount', 'name', 'phone', 'timeline')]
        await expect(page.locator('#process .steps li')).to_have_count(2)
        await expect(form).to_have_attribute('data-endpoint', MOCK if configured else '')
        await expect(page.locator('#guide')).to_be_hidden()
        for code, case in GUIDES.items():
            await villa.select_option(code)
            await expect(page.locator('#guide-price')).to_have_text(case.full)
            await expect(page.locator('#asking-price')).to_contain_text('Rp ' + rupiah(case.asking))
            await expect(amount).to_have_value('')
            await amount.fill(str(case.custom))
            await amount.blur()
            await expect(amount).to_have_value(rupiah(case.custom))
        await villa.select_option('')
        await expect(page.locator('#guide')).to_be_hidden()
        await expect(amount).to_have_value('')
        for code, case in GUIDES.items():
            await villa.select_option(code)
            await expect(amount).to_have_value(rupiah(case.custom))
            await expect(page.locator('#guide-price')).to_have_text(case.full)
            await expect(page.locator('#asking-price')).to_contain_text('Rp ' + rupiah(case.asking))
        await name.fill(NAME)
        await phone.fill(PHONE)
        await timeline.select_option('within-30-days')
        await villa.select_option('VL2941')
        for bad in ['0', '921899999', '1000000000.25', '9007199254740993']:
            await amount.fill(bad)
            await submit.click()
            await expect(amount).to_have_attribute('aria-invalid', 'true')
        assert not posts and not await page.evaluate('window.testOpened'), 'Form sent while invalid'
        await amount.fill('921900000')
        if not configured:
            await expect(submit).to_contain_text('Continue to WhatsApp')
            for i, (code, case) in enumerate(GUIDES.items(), start=1):
                await villa.select_option(code)
                offer = rupiah(case.custom)
                await amount.fill(offer)
                await submit.click()
                await expect(receipt).to_be_hidden()
                opened = await page.evaluate('window.testOpened')
                assert len(opened) == i, opened
                url, target, features = opened[-1]
                link = urlsplit(url)
                assert (link.scheme, link.netloc, link.path) == ('https', 'wa.me', '/6287700151000')
                assert target == '_blank' and 'noopener' in features and 'noreferrer' in features
                draft = parse_qs(link.query)['text'][0]
                assert all(t in draft for t in (code, PHONE, NAME, offer, 'Within 30 days')), draft
            assert not posts
        else:
            await submit.click()
            await asyncio.wait_for(received.wait(), 8)
            await expect(submit).to_be_disabled()
            await expect(receipt).to_be_hidden()
            await form.evaluate('el => el.requestSubmit()')
            await page.wait_for_timeout(120)
            assert len(posts) == 1, 'Duplicate POST while request pending'
            release.set()
            for attempt in (1, 2):
                if attempt == 2:
                    await submit.click()
                await expect(submit).to_be_enabled()
                await expect(status).to_be_visible()
                await expect(status).to_have_text(re.compile(r'\S'))
                await expect(receipt).to_be_hidden()
                await expect(amount).to_have_value('921.900.000')
                await expect(name).to_have_value(NAME)
                assert 'INTERNAL QA ERROR' not in await status.inner_text()
                assert len(posts) == attempt
            assert posts[0] == posts[1], 'Retry did not retain requestId and content'
            await amount.fill('1000000000')
            await submit.click()
            await expect(receipt).to_be_visible()
            await expect(receipt).to_contain_text('KB-42')
            assert len(posts) == 3 and posts[2]['requestId'] != posts[0]['requestId']
            for i, data in enumerate(posts):
                assert str(UUID(data['requestId'])) == data['requestId']
                assert data == dict(
                    requestId=data['requestId'], villaCode='VL2941', currency='IDR',
                    amountIdr=921900000 if i < 2 else 1000000000, name=NAME, phone=PHONE,
                    timeline='within-30-days', source='bidding-villa'), data
            assert not await page.evaluate('window.testOpened'), 'Unexpected WhatsApp handoff'
        assert not failures and len(ctx.pages) == 1, failures
        record = dict(browser=browser.browser_type.name, mode='mock' if configured else 'fallback',
                      passed=True, mockPosts=len(posts), interceptedDrafts=len(await page.evaluate('window.testOpened')))
        print(record, flush=True)
    finally:
        release.set()
        await ctx.close()


async def main():
    async with async_playwright() as pw:
        for name in sys.argv[1:] or ['chrome', 'webkit']:
            if name not in {'chrome', 'webkit'}:
                raise SystemExit('Choose chrome or webkit')
            launch = pw.webkit.launch() if name == 'webkit' else pw.chromium.launch(channel='chrome')
            async with await launch as browser:
                for configured in (False, True):
                    await run(browser, configured)


if __name__ == '__main__':
    asyncio.run(main())
