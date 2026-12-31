"""Run with ENGINE=chromium|firefox|webkit python tests/test_landing.py.

Serve the working tree through Playwright interception. No HTTP server, live
registration, analytics traffic, or access to a real user's browser is needed.
"""
import faulthandler
import gzip
import json
import os
import re
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PLANS = json.loads((ROOT / 'assets/v4-release/launch-offer.json').read_text())['plans']
ENGINE = os.environ.get('ENGINE', 'chromium')
ORIGIN = 'https://evisor.test'
CONSENT = 'evisor_analytics_consent'
CAMPAIGN = 'utm_source=youtube&utm_medium=organic&utm_content=video'
PRIVATE = 'private-draft-123'
SHORTCUTS = (
    'first-client', 'more-clients', 'outreach', 'find-clients', 'coverage',
    'fee-calculator', 'proposals', 'engagement-letters', 'pricing',
)


def local_file(path):
    file = (ROOT / unquote(path).lstrip('/')).resolve()
    if file.is_dir():
        file /= 'index.html'
    assert file.is_relative_to(ROOT) and file.is_file(), f'Missing local target: {path}'
    return file


@contextmanager
def visit(browser, width, height, *, javascript=True, path='/'):
    mobile = width < 500
    context = browser.new_context(
        viewport={'width': width, 'height': height},
        has_touch=mobile, is_mobile=mobile and ENGINE != 'firefox',
        reduced_motion='reduce', java_script_enabled=javascript, service_workers='block',
    )
    errors, tags, assets = [], [], set()

    def intercept(route):
        url = urlsplit(route.request.url)
        if url.netloc == 'www.googletagmanager.com' and url.path == '/gtag/js':
            tags.append(url.query)
            return route.fulfill(content_type='application/javascript', body='/* offline */')
        if url.netloc == 'evisor.test':
            try:
                asset = local_file(url.path)
                assets.add(asset)
                return route.fulfill(path=asset)
            except AssertionError as error:
                errors.append(str(error))
        else:
            errors.append(f'Unexpected request: {url.geturl()}')
        route.abort()

    context.route('**/*', intercept)
    context.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
        configurable: true, value: {writeText: async text => { window.copied = text }}
    })""")
    page = context.new_page()
    page.set_default_timeout(6000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        page.goto(ORIGIN + path)
        if javascript:
            page.wait_for_function("document.fonts.status === 'loaded'")
        initial = sum(len(gzip.compress(f.read_bytes())) for f in assets
                      if f.suffix in ('.html', '.css', '.js', '.svg'))
        assert initial <= 32 * 1024, f'First load exceeds 32 KiB gzip: {initial} bytes'
        if javascript and path == '/':
            first = initial + sum(f.stat().st_size for f in assets if f.suffix in ('.woff2','.webp','.avif'))
            print(f'{width}px estimated initial payload {first} bytes, code {initial} bytes')
            assert first < 310 * 1024, first
        assert not any(f.suffix in ('.mp4', '.webm') for f in assets), 'Video downloaded before play'
        yield page, tags
        assert not errors, errors
    except Exception:
        print(f'FAIL {ENGINE} {width}x{height}, JS={javascript}, {page.url}: {errors}')
        raise
    finally:
        context.close()


def check_layout(page):
    width, content = page.evaluate('''() => [
        document.documentElement.clientWidth, document.documentElement.scrollWidth
    ]''')
    assert content <= width + 1, f'{content}px content overflows {width}px viewport'
    expect(page.locator('h1')).to_be_visible()
    expect(page.locator('a[data-cta=hero]')).to_be_visible()
    expect(page.locator('a[data-cta=hero]')).to_have_attribute(
        'href', re.compile(r'/register\?next=%2Ffind-clients'))


def check_links(page):
    ids = page.locator('[id]').evaluate_all('els => els.map(e => e.id)')
    assert len(ids) == len(set(ids)), 'Duplicate IDs'
    missing = set(SHORTCUTS + ('faq', 'contact')) - set(ids)
    assert not missing, f'Broken shortcuts: {missing}'
    for href in page.locator('a').evaluate_all('links => links.map(a => a.getAttribute("href"))'):
        assert href and href != '#', f'Empty link: {href!r}'
        url = urlsplit(href)
        assert url.scheme in ('', 'https', 'mailto'), href
        if url.netloc in ('', 'evisor.app') and url.scheme != 'mailto':
            local_file(url.path)
            if url.fragment and url.path in ('', '/', '/index.html'):
                assert url.fragment in ids, f'Broken fragment: {href}'
    expect(page.locator('link[rel=canonical]')).to_have_attribute('href', 'https://evisor.app/')
    image = page.locator('meta[property="og:image"]').get_attribute('content')
    local_file(urlsplit(image).path)


def check_signup(link, plan='free', billing='monthly', campaign=False):
    url = urlsplit(link.get_attribute('href'))
    assert (url.scheme, url.netloc, url.path) == ('https', 'my.evisor.app', '/register'), url
    query = parse_qs(url.query, keep_blank_values=True)
    expected = parse_qs(CAMPAIGN) if campaign else {}
    if plan != 'free':
        expected.update(plan=[plan], billing=[billing])
    elif 'next' in query:
        target, = query.pop('next')
        assert target == '/find-clients', target
    assert query == expected and not url.fragment and PRIVATE not in unquote(url.geturl()), url


def check_prices(page, billing='monthly'):
    amount = 'annualMonthly' if billing == 'annual' else 'monthly'
    for key, plan in PLANS.items():
        card = page.locator('#plan-' + key)
        expect(card).to_contain_text(plan['displayName'])
        expect(card.locator('[data-amt]')).to_have_text(f"${plan[amount]}")
        if key != 'free':
            expect(card).to_contain_text(f"${plan['annualMonthly']}")
            expect(card).to_contain_text(f"${plan['annualTotal']:,}")
        check_signup(card.locator(f'a[data-plan="{key}"]'), key, billing)


def check_sample(page):
    # Opening the default example should work before switching industries.
    page.locator('#draft-toggle').press('Enter')
    editor = page.locator('#editor')
    expect(editor).to_have_value(re.compile(r'^Hi there,.*online', re.S))
    original = editor.input_value()
    editor.fill(PRIVATE)
    page.locator('#draft-toggle').press('Enter')
    page.locator('#draft-toggle').press('Enter')
    expect(editor).to_have_value(PRIVATE)
    editor.fill(original)
    page.locator('#draft-toggle').press('Enter')
    messages = set()
    for trade in ('contractor', 'florist', 'cafe'):
        button = page.locator(f'button[data-trade="{trade}"]')
        if page.viewport_size['width'] < 500:
            button.tap()
        else:
            button.press('Enter')
        expect(button).to_have_attribute('aria-pressed', 'true')
        messages.add(page.locator('#opener').inner_text().strip())
        expect(page.locator('#client')).to_have_text(page.locator('#business').inner_text())
        check_layout(page)
    assert len(messages) == 3 and all(messages), messages
    page.locator('#draft-toggle').press('Enter')
    expect(editor).to_be_visible()
    expect(editor).to_have_value(original)
    assert editor.evaluate('el => el.scrollTop') == 0
    editor.fill(PRIVATE)
    page.locator('#copy-email').press('Enter')
    page.wait_for_function('value => window.copied === value', arg=PRIVATE)
    page.locator('[data-trade=florist]').press('Enter')
    assert PRIVATE not in editor.input_value()
    page.locator('[data-trade=cafe]').press('Enter')
    expect(editor).to_have_value(PRIVATE)
    for field, value in (('hours', '8'), ('rate', '50'), ('buffer', '20')):
        expect(page.locator('#' + field)).to_have_value(value)
    for element in ('#fee-total', '#proposal-total'):
        expect(page.locator(element)).to_contain_text('$480')
    page.locator('#hours').fill('10')
    page.locator('#hours').press('Tab')
    for element in ('#fee-total', '#proposal-total'):
        expect(page.locator(element)).to_contain_text('$600')
    page.locator('#rate').fill('')
    expect(page.locator('#proposal-total')).to_have_text('—')
    expect(page.locator('#rate')).to_have_attribute('aria-invalid', 'true')
    page.locator('#rate').fill('50')
    for kind in ('letter', 'proposal'):
        option = page.locator(f'button[data-document="{kind}"]')
        option.press('Enter')
        expect(option).to_have_attribute('aria-pressed', 'true')
        expect(page.locator(f'#{kind}-copy')).to_be_visible()
        expect(page.locator('#proposal-total')).to_contain_text('$600')
        check_layout(page)


def check_accessibility(page):
    if not os.getenv('AXE_PATH'):
        return
    page.add_script_tag(path=os.environ['AXE_PATH'])
    violations = page.evaluate('''async () => (await axe.run(document, {
        runOnly: {type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
    })).violations.map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])])''')
    assert not violations, json.dumps(violations, indent=2)


def check_device(browser, width, height, javascript=True):
    with visit(browser, width, height, javascript=javascript) as (page, tags):
        check_layout(page)
        check_links(page)
        expect(page.locator('a[data-cta=hero]')).to_have_attribute('data-plan', 'free')
        for link in page.locator('a[data-plan=free]').all():
            check_signup(link)
        check_prices(page)
        assert not tags, 'Analytics loaded without consent'
        expect(page.locator('#example')).to_contain_text(re.compile('fictional', re.I))
        if width in (390, 1440):
            expect(page.locator('a[data-cta=hero]')).to_be_in_viewport()
        if not javascript:
            expect(page.locator('[data-billing-opt=annual]')).to_be_hidden()
            expect(page.locator('#draft-toggle')).to_be_hidden()
            return
        if width in (390, 1440) and os.getenv('QA_SCREEN_DIR'):
            folder = Path(os.environ['QA_SCREEN_DIR'])
            folder.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=folder / f'{width}-first-screen.png')
            page.screenshot(path=folder / f'{width}-full.png', full_page=True)
        if width <= 760:
            menu = page.locator('#menu')
            menu.press('Enter')
            expect(page.locator('#mobile-menu')).to_be_visible()
            page.keyboard.press('Escape')
            expect(page.locator('#mobile-menu')).to_be_hidden()
            expect(menu).to_be_focused()
        check_sample(page)
        page.locator('#pricing .plan-matrix summary').press('Enter')
        expect(page.locator('.plan-matrix table')).to_be_visible()
        for billing in ('annual', 'monthly'):
            option = page.locator(f'[data-billing-opt="{billing}"]')
            option.press('Enter')
            expect(option).to_have_attribute('aria-pressed', 'true')
            check_prices(page, billing)
            check_layout(page)
        page.locator('#faq summary').first.press('Enter')
        expect(page.locator('#faq details').first).to_have_js_property('open', True)
        if width in (390, 1440):
            check_accessibility(page)
        assert not tags, 'An interaction started analytics without consent'
    print(f'PASS {ENGINE} {width}x{height} JS={javascript}')


def check_consent(browser):
    path = f'/?{CAMPAIGN}&utm_campaign={PRIVATE}&next=//example.org&gclid=abc'
    with visit(browser, 1280, 850, path=path) as (page, tags):
        hero = page.locator('a[data-cta=hero]')
        check_signup(hero)
        assert not tags
        # Exercise a real click and the page's event handler without leaving the page.
        hero.evaluate("a => a.addEventListener('click', e => e.preventDefault())")
        with page.expect_request('https://www.googletagmanager.com/gtag/js*'):
            page.locator('[data-consent=granted]').click()
        assert page.evaluate('key => localStorage.getItem(key)', CONSENT) == 'granted'
        check_signup(hero, campaign=True)
        page.locator('#draft-toggle').click()
        page.locator('#editor').fill(PRIVATE)
        page.locator('#copy-email').click()
        hero.click()
        events = page.evaluate('JSON.stringify(window.dataLayer)')
        assert 'app_handoff' in events, events
        assert all(token not in events for token in (PRIVATE, 'gclid', 'signup_completed', 'purchase')), events
        page.locator('[data-cookie-settings]').click()
        page.locator('[data-consent=denied]').click()
        check_signup(hero)
        assert page.evaluate('key => localStorage.getItem(key)', CONSENT) == 'denied'
        before = page.evaluate('window.dataLayer.length')
        hero.click()
        assert page.evaluate('window.dataLayer.length') == before
        page.reload()
        expect(page.locator('#cookie-consent')).to_be_hidden()
        assert len(tags) == 1, tags


def check_shortcuts(browser):
    with visit(browser, 390, 844) as (page, tags):
        cases = [(slug + '/?utm_source=qa', '?utm_source=qa#' + slug) for slug in SHORTCUTS]
        cases += [('first-client/?x=1#pricing', '?x=1#pricing'),
                  ('first-client/#quote', '#fee-calculator'),
                  ('pricing/#unknown', '#pricing')]
        for slug, expected in cases:
            print(f'Check {slug}')
            page.goto(f'{ORIGIN}/{slug}', wait_until='commit')
            page.wait_for_url(re.compile('^' + re.escape(f'{ORIGIN}/{expected}') + '$'))
            if slug in ('fee-calculator/?utm_source=qa', 'proposals/?utm_source=qa', 'engagement-letters/?utm_source=qa'):
                expect(page.locator('[data-cta=nav]')).to_have_attribute('href', 'https://my.evisor.app/register')
            if slug.startswith('outreach/'):
                expect(page.locator('#editor')).to_be_visible()
                expect(page.locator('[data-trade=contractor]')).to_have_attribute('aria-pressed', 'true')
            if slug.startswith('engagement-letters/'):
                expect(page.locator('#letter-copy')).to_be_visible()
        page.goto(ORIGIN + '/#email-example')
        expect(page.locator('#editor')).to_be_visible()
        assert not tags
    with visit(browser, 390, 844, javascript=False) as (page, _):
        page.goto(ORIGIN + '/pricing/', wait_until='commit')
        page.wait_for_url(ORIGIN + '/#pricing')


def check_sources(browser):
    # Redirects only pass a known platform. A tagged link takes precedence.
    cases = [
        ('/outreach/', 'https://l.facebook.com/private?x=123', 'facebook', 'referrer'),
        ('/', 'https://www.youtube.com/watch?v=123', 'youtube', 'referrer'),
        ('/?utm_source=instagram&utm_medium=social&utm_campaign=precision&utm_content=bio',
         'https://l.facebook.com/private', 'instagram', 'tagged'),
        ('/', 'https://youtube.com.example.org/private', 'other_referral', 'referrer'),
        ('/', None, 'direct_or_unknown', 'unknown'),
    ]
    for path, referrer, value, method in cases:
        with visit(browser, 390, 844) as (page, tags):
            if referrer:
                # Use an intercepted origin and real link navigation. Setting a synthetic
                # Referer request header does not set document.referrer in all engines.
                def referring_page(route):
                    route.fulfill(content_type='text/html', body=f'<a href="{ORIGIN}{path}">Open Evisor</a>')
                page.route(referrer, referring_page)
                if ENGINE == 'firefox':
                    # Firefox route.fulfill does not pass document.referrer on a
                    # synthetic origin. Supply only this known fixture when absent.
                    page.add_init_script("""
                      if (location.hostname === 'evisor.test' && !document.referrer &&
                          location.pathname === %s) {
                        Object.defineProperty(document, 'referrer', {value: %s});
                      }
                    """ % (json.dumps(urlsplit(path).path), json.dumps(referrer)))
                page.goto(referrer)
                page.get_by_role('link', name='Open Evisor').click(no_wait_after=True)
                destination = '/?via=facebook#outreach' if path == '/outreach/' else path
                page.wait_for_url(re.compile('^' + re.escape(ORIGIN+destination) + '$'), timeout=8000)
                page.wait_for_load_state()
            hero = page.locator('a[data-cta=hero]')
            check_signup(hero)
            assert not tags
            page.locator('[data-consent=granted]').click()
            info = page.evaluate("window.dataLayer.find(x=>x[1]==='landing_context')[2]")
            assert info['landing_source'] == value and info['source_method'] == method, info
            query = parse_qs(urlsplit(hero.get_attribute('href')).query)
            if value in ['facebook', 'youtube', 'instagram']:
                assert query['utm_source'] == [value], query
            else:
                assert 'utm_source' not in query
            if value == 'instagram':
                assert query['utm_content'] == ['bio'] and query['utm_campaign'] == ['precision']
            assert 'private' not in page.evaluate('JSON.stringify(window.dataLayer)')


def check_private_referral(browser):
    # A messaging app or private browser may omit the referrer. A tagged link
    # should still identify the source while a plain link remains unattributed.
    for suffix in ['', '?utm_source=facebook&utm_medium=dm&utm_content=dm']:
        with visit(browser, 390, 844) as (page, tags):
            src = 'https://www.facebook.com/test-link'
            def incoming(route):
                route.fulfill(content_type='text/html', body=f'<a rel="noreferrer" href="{ORIGIN}/first-client/{suffix}">Open</a>')
            page.route(src, incoming)
            page.goto(src)
            page.get_by_role('link', name='Open').click(no_wait_after=True)
            page.wait_for_url(re.compile('^' + re.escape(ORIGIN+'/'+suffix+'#first-client') + '$'), timeout=8000)
            assert not tags
            page.locator('[data-consent=granted]').click()
            info = page.evaluate("window.dataLayer.find(x=>x[1]==='landing_context')[2]")
            assert info['landing_source'] == ('facebook' if suffix else 'direct_or_unknown'), info


def check_review_rotation(browser):
    with visit(browser, 390, 844) as (page, tags):
        page.clock.install()
        page.goto(ORIGIN + '/#stories')
        voices = page.locator('#reviews-list')
        control = page.locator('#review-rotation')
        current = page.locator('.review.current h3')
        expect(voices).to_be_in_viewport(ratio=0.5)
        # Reduced motion defaults to manual selection.
        expect(control).to_have_accessible_name('Play review rotation')
        page.clock.fast_forward(16000)
        expect(current).to_have_text('Greg Thompson')
        page.emulate_media(reduced_motion='no-preference')
        expect(control).to_have_accessible_name('Pause review rotation')
        expect(voices).to_have_attribute('aria-live', 'off')
        page.clock.fast_forward(14000)
        expect(current).to_have_text('Greg Thompson')
        page.clock.fast_forward(1500)
        expect(current).to_have_text('Julian Reyes')
        control.click()
        expect(voices).to_have_attribute('aria-live', 'polite')
        page.clock.fast_forward(16000)
        expect(current).to_have_text('Julian Reyes')
        page.locator('[data-review="3"]').click()
        expect(current).to_have_text('Sarah Jenkins')
        control.click()
        page.clock.fast_forward(16000)
        expect(current).to_have_text('Greg Thompson')
        expect(page.locator('[data-review="0"]')).to_have_attribute('aria-pressed','true')
        assert not tags
    print(f'PASS {ENGINE} review timer, reduced motion, pause, manual selection and wraparound')


def check_demo(browser):
    for width, quality in [(390, 720), (1440, 1080)]:
        with visit(browser, width, 880) as (page, tags):
            player = page.locator('#walkthrough-video')
            assert not player.get_attribute('src')
            expect(player).to_be_hidden()
            expect(page.locator('.poster img')).to_have_attribute('loading', 'lazy')
            expect(page.locator('.review:visible')).to_have_count(1)
            for i, name in enumerate(['Greg Thompson','Julian Reyes','Claire Andrews','Sarah Jenkins']):
                page.locator(f'[data-review="{i}"]').click()
                expect(page.locator('.review:visible h3')).to_have_text(name)
                expect(page.locator('.review:visible p')).to_have_text(re.compile('^“.+”$'))
                image = page.locator('.review:visible img')
                expect(image).to_have_attribute('loading', 'lazy')
                expect(image).to_have_js_property('naturalWidth', 192)
            assert not player.get_attribute('src')
            # Some Linux runners lack licensed H.264 decoding. Simulate only the
            # media clock. Exercise the production event handlers and source choice.
            page.evaluate("""() => {
              const v=document.querySelector('video');
              Object.defineProperty(v,'play',{value:()=>Promise.resolve()});
              Object.defineProperty(v,'duration',{value:73});
              Object.defineProperty(v,'played',{get:()=>({length:1,start:()=>0,end:()=>window.watched||0})});
            }""")
            page.locator('[data-consent=granted]').click()
            page.locator('[data-play=hero]').click()
            expect(player).to_be_visible()
            expect(player).to_have_attribute('src', re.compile(f'precision-{quality}.mp4'))
            expect(player.locator('track')).to_have_attribute('src', re.compile('precision.en.vtt'))
            player.evaluate("v=>v.dispatchEvent(new Event('playing'))")
            page.locator('[data-time="49"]').click()
            player.evaluate("v=>{ window.watched=3; v.dispatchEvent(new Event('timeupdate')) }")
            events = page.evaluate("window.dataLayer.map(x=>x[1])")
            assert 'video_progress' not in events and 'video_start' in events and 'demo_chapter' in events
            player.evaluate("""v=>{window.watched=73;v.dispatchEvent(new Event('timeupdate'));
                v.dispatchEvent(new Event('timeupdate'));v.dispatchEvent(new Event('ended'));}""")
            expect(page.locator('#film-end')).to_be_visible()
            events = page.evaluate("window.dataLayer.map(x=>x[1])")
            assert events.count('video_progress') == 4 and events.count('video_complete') == 1, events
            check_signup(page.locator('[data-cta=video_end]'))
            assert len(tags) == 1
    print(f'PASS {ENGINE} reviews, video controls, conversion events and consented referral sources')



if __name__ == '__main__':
    faulthandler.dump_traceback_later(75, repeat=True)
    with sync_playwright() as playwright:
        browser = getattr(playwright, ENGINE).launch()
        try:
            for viewport in [(320, 640), (375, 812), (390, 844), (430, 932),
                             (640, 450), (760, 900), (768, 1024), (1024, 768), (1440, 900)]:
                check_device(browser, *viewport)
            for viewport in [(375, 812), (1280, 800)]:
                check_device(browser, *viewport, javascript=False)
            check_consent(browser)
            check_private_referral(browser)
            check_sources(browser)
            check_demo(browser)
            check_review_rotation(browser)
            check_shortcuts(browser)
            print(f'PASS {ENGINE} consent and legacy links')
        finally:
            browser.close()
