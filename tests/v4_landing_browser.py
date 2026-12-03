"""Synthetic browser checks. No external submissions or analytics."""
from playwright.sync_api import sync_playwright, expect
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os
import json
from pathlib import Path
Path('qa-screens').mkdir(exist_ok=True)
engine=os.getenv('ENGINE','chromium')
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/launch/'
with sync_playwright() as p:
    browser=p.chromium.launch() if engine=='chromium' else None
    for width,height,reduced in ([(1440,900,'no-preference'),(390,844,'no-preference'),(320,720,'reduce'),(768,900,'reduce'),(1920,1080,'reduce')] if engine=='chromium' else []):
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion=reduced)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1:') else r.abort())
        page.add_init_script("localStorage.setItem('evisor_analytics_consent','denied')")
        page.goto(base+'?utm_source=qa',wait_until='domcontentloaded')
        page.wait_for_function("window.__evLandingReady === true && document.documentElement.dataset.v4Experience === 'ready'")
        assert page.locator('.plan').count()==4
        assert page.locator('.paid-plans .plan').count()==3
        assert page.locator('#plan-free').evaluate("e=>!e.closest('.paid-plans')")
        assert page.locator('#plan-free').evaluate("e=>e.getBoundingClientRect().bottom<document.querySelector('.paid-plans').getBoundingClientRect().top")
        assert page.locator('.plan.is-picked').count()==0
        assert page.locator('.plan.is-rec').count()==0
        assert page.locator('[data-practice-lab]').get_attribute('data-lazy-ready') is None
        assert page.locator('#after').get_attribute('data-lazy-ready') is None
        page.locator('[data-finder-pick=free]').click()
        assert page.locator('#plan-free').evaluate("e=>e.classList.contains('is-picked')")
        assert 'Suggested starting point: Free' in page.locator('[data-finder-result]').inner_text()
        page.locator('[data-finder-pick=firm]').click()
        assert page.locator('#plan-firm').evaluate("e=>e.classList.contains('is-picked')")
        page.locator('[data-finder-clear]').click()
        assert page.locator('.plan.is-picked').count()==0
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_function("window.scrollY<2")
        page.screenshot(path=f'qa-screens/{width}-hero.png', animations='allow')
        chain=page.locator('[data-chain]')
        assert page.locator('[data-chain-pause], [data-v4-replay]').count()==0
        assert page.locator('[data-chain-rail] circle').count()==4
        assert page.locator('[data-rail-base]').count()==2
        assert page.locator('[data-rail-base]').evaluate_all("es=>es.every(e=>e.getTotalLength()>0&&e.getAttribute('d').includes(' C'))")
        assert page.locator('[data-chain-rail]').get_attribute('data-orientation')==('horizontal' if width>=900 else 'vertical')
        assert page.locator('[data-chain]').evaluate("""e=>{let cs=[...e.querySelectorAll('.chain-card')],ps=[...e.querySelectorAll('[data-rail-base]')],wide=innerWidth>=900;return ps.every((p,i)=>{let a=p.getPointAtLength(0),b=p.getPointAtLength(p.getTotalLength()),c=cs[i],n=cs[i+1];return wide?Math.abs(a.x-c.offsetLeft-c.offsetWidth)<1&&Math.abs(b.x-n.offsetLeft)<1:Math.abs(a.y-c.offsetTop-c.offsetHeight)<1&&Math.abs(b.y-n.offsetTop)<1})}""")
        assert page.locator('[data-coverage-select] option').count()==52
        assert page.locator('[data-coverage-select] option').evaluate_all("opts=>opts.every(o=>!o.value||/^US-[A-Z]{2}$/.test(o.value))")
        assert page.locator('.hero [data-count]').count()==1
        assert page.locator('.hero .cc-fee').text_content().count('$')==1
        assert page.locator('main > section').nth(1).get_attribute('id')=='asking'
        if reduced=='no-preference':
            chain.scroll_into_view_if_needed()
            page.mouse.move(0,0)
            page.wait_for_function("document.querySelector('[data-chain]').classList.contains('hero-loop-running')")
            if width==1440:
                page.wait_for_function("Number(document.querySelector('[data-chain]').dataset.cycles||0)>=2",timeout=26000)
                page.wait_for_function("document.querySelector('.chain-card').getAnimations().some(a=>a.animationName==='hero-flow-focus-1'&&a.currentTime%10000>2500&&a.currentTime%10000<3000)",timeout=12000)
                page.screenshot(path='qa-screens/1440-hero-loop.png')
            else:
                page.screenshot(path='qa-screens/390-hero-loop.png')
            assert page.locator('[data-rail-fill]').first.evaluate("e=>getComputedStyle(e).animationPlayState")=='running'
            page.locator('[data-chain] .chain-card').first.hover()
            page.wait_for_function("!document.querySelector('[data-chain]').classList.contains('hero-loop-running')")
            page.mouse.move(0,0)
            page.locator('[data-motion-setting]').click()
            assert page.locator('[data-motion-setting]').get_attribute('aria-pressed')=='true'
            assert not chain.evaluate("e=>e.classList.contains('hero-loop')")
            page.locator('[data-motion-setting]').click()
            assert page.locator('[data-motion-setting]').get_attribute('aria-pressed')=='false'
        else:
            assert not chain.evaluate("e=>e.classList.contains('hero-loop')")
            assert page.locator('.hero [data-count]').text_content()=='$1,180'
        assert page.title()==page.locator('meta[property="og:title"]').get_attribute('content')
        print('Initial pricing:',repr(page.locator('#plan-starter [data-amt]').text_content()),repr(page.locator('#plan-starter [data-billed]').text_content()),page.evaluate("window.EVISOR_CONFIG.defaultBilling"),page.evaluate("window.EVISOR_CONFIG.currency"),flush=True)
        assert page.locator('#plan-starter [data-amt]').text_content().strip()=='$25', page.locator('#plan-starter').text_content()
        page.locator('[data-billing-opt=annual]').click()
        assert page.locator('#plan-starter [data-amt]').text_content().strip()=='$19'
        assert page.locator('#plan-firm [data-amt]').text_content().strip()=='$113'
        assert '$228 billed yearly' in page.locator('#plan-starter [data-billed]').text_content()
        page.locator('[data-billing-opt=monthly]').click()
        assert page.locator('#plan-practice [data-amt]').text_content().strip()=='$59'
        assert '$12,000' in page.locator('#gc-result').text_content()
        page.locator('[data-lab-underquote]').click()
        assert page.evaluate('location.hash')=='#practice'
        expect(page.locator('#practice-title')).to_be_in_viewport(timeout=6000)
        assert page.locator('[data-practice-lab]').get_attribute('data-lazy-ready')=='true'
        assert page.locator('#lab-adjust').input_value()=='25'
        assert page.locator('[data-lab-delta]').text_content()=='+$12,000'
        page.locator('[data-lab-reset]').click()
        assert page.locator('[data-lab-delta]').text_content()=='+$16,800'
        assert page.locator('#founder-title').count()==1
        assert 'About Evisor' in page.locator('#founder').text_content()
        assert 'Independently operated by an individual' in page.locator('.footer-base').text_content()
        assert '5.3×' in page.locator('.roi-headline').inner_text()
        assert '$2,880' in page.locator('.roi-headline').inner_text()
        assert page.locator('.roi-headline').is_visible()
        assert page.locator('#founder a[href="mailto:hello@evisor.app"]').count()==1
        assert 'Archive completed records' in page.locator('#plan-free').text_content()
        page.locator('#founder').scroll_into_view_if_needed()
        page.screenshot(path=f'qa-screens/{width}-founder.png')
        assert page.locator('.roi-disclosure').get_attribute('open') is None
        page.locator('.roi-disclosure summary').click()
        assert '$2,880' in page.locator('[data-roi-out]').text_content()
        assert '5.3×' in page.locator('[data-roi-out]').text_content()
        assert '8.9× on revenue' in page.locator('[data-roi-out]').text_content()
        page.locator('[data-roi-input]').scroll_into_view_if_needed()
        page.locator('[data-roi-input]').evaluate("(el)=>{el.value='800';el.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert '$9,600' in page.locator('[data-roi-out]').text_content()
        assert '$5,760' in page.locator('[data-roi-out]').text_content()
        assert '10.7×' in page.locator('[data-roi-out]').text_content()
        page.locator('[data-v4-onb-next]').click()
        assert '3 of 5' in page.locator('[data-onb-count]').text_content()
        assert page.locator('#after').get_attribute('data-lazy-ready')=='true'
        page.locator('[data-v4-onb-next]').click()
        page.locator('[data-v4-onb-next]').click()
        assert page.locator('[data-v4-onb-next]').is_disabled()
        assert '5 of 5' in page.locator('[data-onb-count]').text_content()
        page.locator('[data-v4-onb-reset]').click()
        assert '2 of 5' in page.locator('[data-onb-count]').text_content()
        assert page.locator('[data-v4-ren-result]').text_content().strip()=='$1,092'
        page.locator('[data-v4-ren-rate]').scroll_into_view_if_needed()
        page.locator('[data-v4-ren-rate]').evaluate("(el)=>{el.value='10';el.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert page.locator('[data-v4-ren-result]').text_content().strip()=='$2,184'
        assert page.locator('[data-ren="1180"]').text_content().strip()=='$1,298/mo'
        assert page.locator('[data-v4-ren-mock-rate]').text_content().strip()=='10%'
        page.locator('[data-swatch="#1f4e79"]').click()
        assert page.locator('[data-brand-page]').evaluate("(el)=>el.style.getPropertyValue('--firm')")=='#1f4e79'
        page.locator('[data-v4-persona-pick="2"]').click()
        assert page.locator('[data-v4-persona-panel="2"]').is_visible()
        assert 'Suggested starting point: Practice' in page.locator('[data-finder-result]').inner_text()
        assert page.locator('#plan-practice').evaluate("e=>e.classList.contains('is-picked')")
        page.locator('[data-v4-tour]').scroll_into_view_if_needed()
        if reduced=='no-preference':
            page.mouse.move(0,0)
            page.wait_for_function("document.querySelector('[data-v4-tour]').classList.contains('v4-running')")
            page.wait_for_function("document.querySelector('[data-v4-stage=\"1\"]').getAttribute('aria-pressed')==='true'",timeout=12000)
        page.locator('[data-v4-stage="1"]').click()
        assert page.locator('[data-v4-panel="1"]').is_visible()
        page.locator('[data-v4-next]').click()
        assert page.locator('[data-v4-panel="2"]').is_visible()
        page.locator('[data-coverage-select]').select_option('US-NY')
        assert 'New York' in page.locator('[data-coverage-result]').text_content()
        assert 'paid plan' in page.locator('[data-coverage-result]').text_content()
        assert 'Find your first or next client' in page.locator('[data-hero-h1]').text_content()
        page.locator('[data-coverage-select]').select_option('US-TX')
        assert 'Discovery not yet confirmed: Texas' in page.locator('[data-coverage-result]').text_content()
        assert page.locator('[data-coverage-result] a').first.get_attribute('href')=='#fee-calculator'
        assert 'Charge for the work you do' in page.locator('[data-hero-h1]').text_content()
        assert 'Price. Sign. Renew.' in page.locator('[data-dock-txt]').text_content()
        page.locator('[data-finder-pick=starter]').click()
        assert 'Discovery is not confirmed' in page.locator('[data-finder-result]').inner_text()
        capture=page.locator('[data-coverage-capture]')
        expect(capture).to_be_visible()
        received=[]
        def coverage_mock(route):
            received.append(route.request.post_data_json)
            route.fulfill(status=200,content_type='application/json',body=json.dumps({'success':True}),headers={'access-control-allow-origin':'*'})
        page.route('https://formsubmit.co/ajax/hello@evisor.app',coverage_mock)
        capture.locator('input[type=email]').fill('synthetic@example.invalid')
        capture.locator('button').click()
        assert not received
        capture.locator('input[type=checkbox]').check()
        capture.locator('button').click()
        expect(capture.locator('[role=status]')).to_have_text('Your request was received. Thank you.')
        assert received and received[-1]['email']=='synthetic@example.invalid' and 'US-TX' in received[-1]['message']
        page.locator('[data-coverage-select]').select_option('')
        assert 'Find your first or next client' in page.locator('[data-hero-h1]').text_content()
        page.locator('[data-sign-pad]').click()
        page.wait_for_function("document.querySelector('[data-sign-done]').classList.contains('is-on')")
        page.locator('[data-sign-replay]').click()
        assert not page.locator('[data-sign-done]').evaluate("(e)=>e.classList.contains('is-on')")
        assert page.locator('#plan-starter [data-cta]').get_attribute('href')=='https://my.evisor.app/register?plan=starter&billing=monthly&utm_source=qa'
        assert page.locator('#plan-free [data-cta]').get_attribute('href')=='https://my.evisor.app/register?utm_source=qa'
        assert page.locator('[data-cta="hero_primary"]').get_attribute('href')=='https://my.evisor.app/register?utm_source=qa'
        assert 'Colorado, New York and Oregon' in page.locator('.edition-notice').text_content()
        assert 'Request V4 access' not in page.locator('body').inner_text()
        assert 'Evisor V4' not in page.title()
        assert page.locator('[data-fee-total]').text_content()=='$552'
        page.locator('#fee-hours').evaluate("e=>{e.value='10';e.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert page.locator('[data-fee-total]').text_content()=='$690'
        assert page.locator('[data-fee-formula]').text_content()=='10 × $60 × 1.15'
        page.locator('[data-fee-copy]').click()
        expect(page.locator('[data-fee-copy-status]')).not_to_be_empty()
        assert 'Estimate copied' in page.locator('[data-fee-copy-status]').text_content() or '$690/month' in page.locator('[data-fee-copy-status]').text_content()
        assert page.locator('[data-lab-delta]').text_content()=='+$16,800'
        page.locator('#lab-name').fill('Harbor Bookkeeping')
        assert page.locator('[data-lab-name]').text_content()=='Harbor Bookkeeping'
        page.locator('#lab-new').evaluate("(el)=>{el.value='5';el.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert page.locator('[data-lab-delta]').text_content()=='+$26,400'
        assert page.locator('[data-lab-contribution]').text_content()=='$15,840'
        page.locator('[data-lab-reset]').click()
        assert page.locator('[data-lab-name]').text_content()=='Your practice'
        assert page.locator('[data-lab-delta]').text_content()=='+$16,800'
        assert page.locator('[data-lab-current]').text_content()=='$48,000'
        assert page.locator('[data-lab-total]').text_content()=='$64,800'
        page.locator('#lab-clients').evaluate("(el)=>{el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}))}")
        page.locator('#lab-new').evaluate("(el)=>{el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert page.locator('[data-lab-total]').text_content()=='$0'
        page.locator('[data-lab-reset]').click()
        page.evaluate("window.scrollTo(0,1000)")
        page.wait_for_function("document.querySelector('[data-nav]').classList.contains('is-scrolled')")
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth+1")
        if width<=390:
            page.locator('[data-menu-toggle]').click()
            assert page.locator('[data-menu]').is_visible()
            page.keyboard.press('Escape')
            assert page.locator('[data-menu]').is_hidden()
        page.locator('.plan-matrix summary').click()
        assert '900 shared' in page.locator('.plan-matrix').inner_text()
        assert '3 active each' in page.locator('.plan-matrix').inner_text()
        assert page.locator('.plan-matrix').get_attribute('open') is not None
        page.locator('#plan-free').scroll_into_view_if_needed()
        page.screenshot(path=f'qa-screens/{width}-plans.png')
        assert not errors, errors
        assert page.locator('[data-nav] .reading-progress').count()==1
        assert page.locator('#coverage').evaluate("e=>e.closest('.hero')!==null")
        assert page.locator('#straight .alternative-grid article').count()==4
        assert page.locator('[data-faq-id=international]').count()==1
        assert page.locator('#founder').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        print(f'PASS {width}x{height} {reduced}: core init, pricing, calculators, onboarding, renewal slider, brand colors, persona, tour, coverage, signing, signup routes, practice planner, nav, no overflow')
        page.close()
    if browser:
        page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:') else r.abort())
        page.goto(base+'?area=US-TX',wait_until='domcontentloaded')
        page.wait_for_function("window.__evLandingReady === true && document.documentElement.dataset.v4Experience === 'ready'")
        assert page.locator('[data-coverage-select]').input_value()=='US-TX'
        assert 'Charge for the work you do' in page.locator('[data-hero-h1]').text_content()
        assert 'Price. Sign. Renew.' in page.locator('[data-dock-txt]').text_content()
        assert page.locator('[data-coverage-capture]').is_visible()
        print('PASS uncovered-state deep link: fee-first hero, coverage request, aligned sticky CTA')
        page.close()
        page=browser.new_page(viewport={'width':390,'height':844},java_script_enabled=False)
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:') else r.abort())
        page.goto(base,wait_until='domcontentloaded')
        assert 'Find your first or next client' in page.locator('[data-hero-h1]').text_content()
        assert 'Archive completed records' in page.locator('#plan-free').text_content()
        assert page.locator('#founder-title').is_visible()
        assert page.locator('[data-cta="hero_primary"]').get_attribute('href')=='https://my.evisor.app/register'
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth+1")
        print('PASS 390px no-JavaScript: readable hero, founder note, plan limits and signup fallback')
        page.close()
        browser.close()
    # Cross-engine smoke: use the same exact candidate in WebKit (Safari engine).
    browser=p.webkit.launch() if engine=='webkit' else None
    for width,height in ([(390,844),(1440,900)] if engine=='webkit' else []):
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1:') else r.abort())
        page.add_init_script("localStorage.setItem('evisor_analytics_consent','denied')")
        page.goto(base,wait_until='domcontentloaded')
        page.wait_for_function("window.__evLandingReady === true && document.documentElement.dataset.v4Experience === 'ready'")
        page.locator('[data-billing-opt=annual]').scroll_into_view_if_needed()
        page.locator('[data-billing-opt=annual]').click()
        try:
            expect(page.locator('#plan-firm [data-amt]')).to_have_text('$113',timeout=4000)
        except Exception:
            print('WebKit pricing diagnostic:',page.locator('[data-billing-opt=annual]').get_attribute('aria-checked'),repr(page.locator('#plan-firm [data-amt]').text_content()),page.evaluate("window.scrollY"),page.locator('[data-billing-opt=annual]').evaluate("e=>{let r=e.getBoundingClientRect();return {rect:r.toJSON(),hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,300)}}"),errors,flush=True)
            raise
        page.locator('#lab-new').evaluate("(el)=>{el.value='5';el.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert page.locator('[data-lab-delta]').text_content()=='+$26,400'
        page.locator('[data-v4-stage="3"]').scroll_into_view_if_needed()
        page.locator('[data-v4-stage="3"]').click()
        expect(page.locator('[data-v4-panel="3"]')).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth+1")
        assert not errors, errors
        assert page.locator('[data-chain-rail] circle').count()==4
        assert page.locator('[data-coverage-select] option').count()==52
        assert page.locator('[data-chain-pause], [data-v4-replay]').count()==0
        page.screenshot(path=f'qa-screens/webkit-{width}-tour.png')
        print(f'PASS WebKit {width}x{height}: initialization, billing, planner, tour, no overflow')
        page.close()
    if browser: browser.close()
server.shutdown()
