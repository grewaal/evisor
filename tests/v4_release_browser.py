"""Offline browser qualification. No external requests or real signup/billing."""
import functools
import gzip
import json
import http.server
import os
import pathlib
import threading
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

root=pathlib.Path(__file__).resolve().parents[1]
catalog=json.loads((root/'assets/v4-release/launch-offer.json').read_text())['plans']
for name,w,h in [('favicon-16.png',16,16),('favicon-32.png',32,32),('apple-touch-icon.png',180,180),('icon-192.png',192,192),('icon-512.png',512,512),('og.png',1200,630)]:
    data=(root/'assets/v4-release'/name).read_bytes()
    assert data[:8]==b'\x89PNG\r\n\x1a\n'
    assert int.from_bytes(data[16:20],'big')==w and int.from_bytes(data[20:24],'big')==h
assert (root/'favicon.ico').read_bytes()[:4]==b'\x00\x00\x01\x00'
assert (root/'favicon.svg').read_bytes()==(root/'assets/v4-release/favicon.svg').read_bytes()
for alias,source in [('favicon-16x16.png','favicon-16.png'),('favicon-32x32.png','favicon-32.png'),('apple-touch-icon.png','apple-touch-icon.png'),('og-image.png','og.png'),('favicon.ico','favicon.ico')]:
    assert (root/alias).read_bytes()==(root/'assets/v4-release'/source).read_bytes()
initial=['index.html','assets/v4-release/landing.css','assets/v4-release/config.js','assets/v4-release/landing.js','assets/v4-release/experience.js']
compressed=sum(len(gzip.compress((root/f).read_bytes(),compresslevel=9)) for f in initial)
assert compressed <= 140*1024, compressed
print(f'PASS initial HTML/CSS/JS gzip estimate {compressed} bytes (140 KiB budget)',flush=True)
assert (root/'assets/fonts/dm-sans-latin-opsz.woff2').stat().st_size <= 120*1024
screens=root/'qa-screens'
screens.mkdir(exist_ok=True)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
engine=os.environ.get('ENGINE','chromium')
viewports=[(1440,900,'no-preference'),(390,844,'no-preference'),(320,720,'reduce'),(768,900,'reduce'),(1920,1080,'reduce')] if engine=='chromium' else [(390,844,'no-preference'),(1440,900,'no-preference')]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    for width,height,motion in viewports:
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion=motion)
        page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
        errors=[]
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.goto(base+'/?area=US-TX&utm_source=qa',wait_until='domcontentloaded')
        try:
            page.wait_for_function('window.__evLandingReady === true',timeout=10000)
        except Exception:
            print('PAGE ERRORS',errors,flush=True)
            raise
        assert page.title()=='Evisor | Find Clients, Pricing & Agreements for Bookkeepers'
        assert page.locator('meta[property="og:title"]').get_attribute('content')==page.title()
        assert page.locator('link[rel="canonical"]').get_attribute('href')=='https://evisor.app/'
        assert page.locator('meta[property="og:site_name"]').get_attribute('content')=='Evisor'
        assert 'noindex' not in page.locator('meta[name="robots"]').get_attribute('content')
        graph=json.loads(page.locator('script[type="application/ld+json"]').inner_text())['@graph']
        assert any(x.get('@type')=='WebSite' and x.get('name')=='Evisor' and x.get('url')=='https://evisor.app/' for x in graph)
        assert page.locator('link[rel="icon"][sizes="192x192"]').get_attribute('href')=='/assets/v4-release/icon-192.png'
        assert page.request.get(base+'/robots.txt').ok and 'Sitemap: https://evisor.app/sitemap.xml' in page.request.get(base+'/robots.txt').text()
        assert '<loc>https://evisor.app/</loc>' in page.request.get(base+'/sitemap.xml').text()
        assert page.locator('a.brand').evaluate_all("els=>els.every(a=>a.getAttribute('href')==='/')")
        for icon in page.locator('link[rel="icon"],link[rel="apple-touch-icon"],link[rel="manifest"]').evaluate_all("els=>els.map(e=>e.getAttribute('href'))"):
            assert page.request.get(base+icon).ok
        config=page.evaluate('window.EVISOR_CONFIG')
        for plan in config['plans']:
            source=catalog[plan['key']]
            assert plan['name']==source['displayName']
            assert plan['price']=={'monthly':source['monthly'],'annualMonthly':source['annualMonthly'],'annualTotal':source['annualTotal']}
            assert plan['contract']['documentSends']==source['limits']['monthlyDocumentSends']
            assert plan['contract']['clients']==source['limits']['clients']
            assert plan['contract']['unlocks']==(source['findclients']['unlocksPerMonthOrg'] or source['findclients']['unlocksPerMonth'])
            assert plan['contract']['seats']==source['seats']
            assert plan['contract']['territories']==source['findclients']['territories']
        assert page.locator('.release-plans .plan').count()==3
        assert page.locator('#plan-free').evaluate("e=>!e.closest('.release-plans') && e.getBoundingClientRect().top>document.querySelector('.release-plans').getBoundingClientRect().bottom")
        free=page.locator('#plan-free')
        expect(free.locator('.free-access-note')).to_have_text("Explore at your own pace. Find Clients starts with Essentials.")
        assert free.evaluate("e=>getComputedStyle(e).display==='grid'")
        if width>800:
            assert free.evaluate("e=>Math.abs(e.getBoundingClientRect().width-document.querySelector('.release-plans').getBoundingClientRect().width)<3 && e.getBoundingClientRect().width>e.getBoundingClientRect().height*2")
            assert free.evaluate("e=>e.querySelector('.free-identity').getBoundingClientRect().left<e.querySelector('.free-details').getBoundingClientRect().left && e.querySelector('.free-details').getBoundingClientRect().left<e.querySelector('.free-action-quiet').getBoundingClientRect().left")
        assert page.locator('.pricing .plan-name').all_text_contents()==['Essentials','Growth','Firm','Free']
        assert page.locator('[data-finder], [data-coverage-form], .free-strip').count()==0
        assert 'All 50 states' not in page.locator('#coverage').inner_text()
        assert page.locator('[data-location-confirm]').is_hidden()
        assert page.locator('.hero-copy .hero-facts,.hero-copy .hero-market-line').count()==0
        assert page.locator('#location-title').inner_text()=='Find clients near you'
        assert page.locator('#location-help').is_hidden() or 'Select your state' in page.locator('#location-help').inner_text()
        state=page.locator('#location-state')
        state.fill('Cal')
        expect(page.get_by_role('option',name='California CA')).to_be_visible()
        state.press('ArrowDown')
        state.press('Enter')
        expect(page.locator('[data-location-status]')).to_have_text('California is covered.')
        assert 'ZIP code' in page.locator('[data-location-copy]').inner_text()
        page.screenshot(path=str(screens/f'{width}-location-confirm.png'))
        state.fill('Atlantis')
        assert page.locator('[data-location-confirm]').is_hidden()
        assert 'No matching US state' in page.locator('#location-help').inner_text()
        state.fill('NY')
        page.get_by_role('option',name='New York NY').click()
        expect(page.locator('[data-location-status]')).to_have_text('New York is covered.')
        page.locator('[data-location-confirm] a').click()
        assert page.evaluate('location.hash')=='#pricing'
        expect(page.locator('#pricing-title')).to_be_in_viewport()
        expect(page.locator('[data-pricing-location]')).to_contain_text('New York')
        assert page.locator('a[data-start-plans]').evaluate_all("els=>els.every(e=>e.getAttribute('href')==='#pricing')")
        assert page.locator('a[href^="https://my.evisor.app/register"]').count()==4
        assert page.locator('#plan-free a').get_attribute('href').startswith('https://my.evisor.app/register')
        shortcut=page.locator('a[data-cta="pricing_free_jump"]')
        assert shortcut.get_attribute('href')=='#plan-free'
        assert shortcut.evaluate("e=>e.getBoundingClientRect().bottom<document.querySelector('.release-plans').getBoundingClientRect().top")
        shortcut.click()
        assert page.evaluate('location.hash')=='#plan-free'
        expect(page.locator('#plan-free')).to_be_in_viewport()
        expect(page.locator('#plan-free')).to_be_focused()
        page.locator('#location-state').fill('DC')
        page.locator('#location-state').press('Enter')
        expect(page.locator('[data-location-status]')).to_have_text('District of Columbia is covered.')
        page.locator('[data-location-clear]').click()
        assert page.locator('[data-location-confirm]').is_hidden()
        assert page.locator('[data-pricing-location]').is_hidden()
        
        assert 'Find your first or next client.' in page.locator('[data-hero-h1]').inner_text()
        assert page.evaluate('window.EVISOR_CONFIG.coverage.live.length')==51
        assert page.locator('[data-billing-opt=annual]').get_attribute('aria-checked')=='true'
        assert page.locator('.pricing [data-amt]').all_text_contents()==['$29','$69','$139','$0']
        for key,total in [('starter','$348'),('practice','$828'),('firm','$1,668')]:
            assert total+' billed yearly' in page.locator(f'#plan-{key} [data-billed]').inner_text()
            query=parse_qs(urlparse(page.locator(f'#plan-{key} a[data-plan]').get_attribute('href')).query)
            assert query['plan']==[key] and query['billing']==['annual'] and query['utm_source']==['qa']
        page.locator('[data-billing-opt=monthly]').click()
        assert page.locator('.pricing [data-amt]').all_text_contents()==['$39','$89','$179','$0']
        assert parse_qs(urlparse(page.locator('#plan-practice a[data-plan]').get_attribute('href')).query)['billing']==['monthly']
        page.locator('[data-billing-opt=annual]').click()
        assert page.locator('.pricing [data-amt]').all_text_contents()==['$29','$69','$139','$0']
        page.locator('#pricing').scroll_into_view_if_needed()
        page.screenshot(path=str(screens/f'{width}-pricing.png'))
        page.locator('.plan-matrix summary').click()
        assert '100 shared' in page.locator('.plan-matrix').inner_text()
        assert '3 each' in page.locator('.plan-matrix').inner_text()
        page.locator('.roi-disclosure summary').click()
        assert '3.5×' in page.locator('[data-roi-out]').inner_text()
        assert '$828' in page.locator('[data-roi-out]').inner_text()
        assert '5.8× on revenue' in page.locator('[data-roi-out]').inner_text()
        page.locator('[data-v4-persona-pick="2"]').click()
        assert page.locator('.plan.is-picked').count()==0
        page.locator('[data-chain]').scroll_into_view_if_needed()
        expect(page.locator('[data-chain-rail] circle')).to_have_count(4)
        assert page.locator('[data-rail-base]').evaluate_all("es=>es.every(e=>e.getTotalLength()>0&&e.getAttribute('d').includes(' C'))")
        page.screenshot(path=str(screens/f'{width}-hero.png'))
        page.locator('#fee-hours').evaluate("(e)=>{e.value='10';e.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert page.locator('[data-fee-hours-out]').inner_text()=='10'
        page.locator('[data-lab-underquote]').click()
        assert page.locator('[data-lab-delta]').inner_text()=='+$12,000'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not errors,errors
        page.close()
        print(f'PASS {engine} {width}x{height} {motion}',flush=True)
    # iPhone-style touch context, not just a narrow desktop viewport.
    device=dict(p.devices['iPhone 13'])
    device.pop('default_browser_type',None)
    touch=browser.new_page(**device)
    touch.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
    touch.goto(base+'/',wait_until='domcontentloaded')
    touch.wait_for_function('window.__evLandingReady === true')
    state=touch.locator('#location-state')
    state.tap()
    state.fill('new')
    touch.get_by_role('option',name='New York NY').tap()
    expect(touch.locator('[data-location-status]')).to_have_text('New York is covered.')
    assert state.input_value()=='New York'
    assert touch.locator('#location-suggestions').is_hidden()
    assert touch.evaluate("document.activeElement.id!=='location-state'")
    # Deterministically replay the iOS blur-before-selection order.
    state.fill('new')
    opt=touch.get_by_role('option',name='New Jersey NJ')
    opt.evaluate("""el=>{let t={identifier:1,clientX:40,clientY:40};let e=new Event('touchstart',{bubbles:true,cancelable:true});Object.defineProperty(e,'touches',{value:[t]});el.dispatchEvent(e);document.querySelector('#location-state').blur();}""")
    expect(opt).to_be_visible()
    opt.evaluate("""el=>{let e=new Event('touchend',{bubbles:true,cancelable:true});Object.defineProperty(e,'changedTouches',{value:[{identifier:1,clientX:40,clientY:40}]});el.dispatchEvent(e);}""")
    expect(touch.locator('[data-location-status]')).to_have_text('New Jersey is covered.')
    assert state.input_value()=='New Jersey'
    # A scrolling gesture must not accidentally select a state.
    state.fill('new')
    opt=touch.get_by_role('option',name='New Mexico NM')
    opt.evaluate("""el=>{let start=new Event('touchstart',{bubbles:true,cancelable:true});Object.defineProperty(start,'touches',{value:[{identifier:2,clientX:40,clientY:40}]});el.dispatchEvent(start);let move=new Event('touchmove',{bubbles:true});Object.defineProperty(move,'touches',{value:[{identifier:2,clientX:40,clientY:90}]});el.dispatchEvent(move);let end=new Event('touchend',{bubbles:true,cancelable:true});Object.defineProperty(end,'changedTouches',{value:[{identifier:2,clientX:40,clientY:90}]});el.dispatchEvent(end);}""")
    assert touch.locator('[data-location-confirm]').is_hidden()
    opt.tap()
    expect(touch.locator('[data-location-status]')).to_have_text('New Mexico is covered.')
    touch.locator('[data-location-confirm] a').tap()
    assert touch.evaluate('location.hash')=='#pricing'
    expect(touch.locator('[data-pricing-location]')).to_contain_text('New Mexico')
    touch.close()
    print(f'PASS {engine} iPhone touch, blur-before-touchend, scroll gesture and CTA',flush=True)
    page=browser.new_page(viewport={'width':390,'height':844},java_script_enabled=False)
    page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
    page.goto(base+'/',wait_until='domcontentloaded')
    assert page.locator('.pricing .plan-name').all_text_contents()==['Essentials','Growth','Firm','Free']
    assert page.locator('.pricing [data-amt]').all_text_contents()==['$29','$69','$139','$0']
    assert 'billing=annual' in page.locator('#plan-starter a[data-plan]').get_attribute('href')
    assert 'Find Clients starts with Essentials' in page.locator('#plan-free').inner_text()
    assert page.locator('a[data-cta="pricing_free_jump"]').get_attribute('href')=='#plan-free'
    assert not page.locator('.billing').is_visible()
    assert page.locator('#coverage').is_visible()
    assert page.locator('[data-location-ui]').is_hidden()
    assert page.locator('#plan-free a').get_attribute('href')=='https://my.evisor.app/register'
    assert page.locator('a[data-start-plans]').evaluate_all("els=>els.every(e=>e.getAttribute('href')==='#pricing')")
    print('PASS no-JavaScript',flush=True)
    page.close()
    browser.close()
server.shutdown()
