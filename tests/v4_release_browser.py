"""Offline browser qualification. No external requests or real signup/billing."""
import functools
import hashlib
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
initial=['index.html','assets/v4-release/landing.css','assets/v4-release/config.js','assets/v4-release/landing.js','assets/v4-release/experience.js','assets/v4-release/district.svg']
for name in ('stories.css','stories.js'):
    if name in (root/'index.html').read_text():
        initial.append('assets/v4-release/'+name)
compressed=sum(len(gzip.compress((root/f).read_bytes(),compresslevel=9)) for f in initial)
assert compressed <= 60*1024, compressed
print(f'PASS initial HTML/CSS/JS gzip estimate {compressed} bytes (60 KiB budget)',flush=True)
assert (root/'assets/fonts/dm-sans-latin-opsz.woff2').stat().st_size <= 120*1024
screens=root/'qa-screens'
screens.mkdir(exist_ok=True)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
# Lock the published text independently of the generated DOM. Keep drafts out of fixtures.
statements={
    'Greg Thompson': 'c64ce7e5a8df9c428834a64e97f8294d431db480a2ad6ccb8f432b9acbb1957a',
    'Julian Reyes': '745fd6df12202042ca0e353bd901dd186d2355b035cb24997b50e7e28f947e6d',
    'Claire Andrews': '32833cd7200cad65feb82d4da7115a88033d433f2620368d3290d997115f5af1',
    'Sarah Jenkins': '7c294b6bb0d310aa8443c4c62b8a1621261e96a93d98b6c10ea2dd1195d58ca9',
}
stories=json.loads((root/'tests/stories.json').read_text())
assert [s['credit'] for s in stories]==list(statements)
for story in stories:
    assert hashlib.sha256(story['statement'].encode()).hexdigest()==statements[story['credit']], story['credit']
    assert not story['disclosure']
assert [(s['leadSentences'],s['emphasis']) for s in stories]==[
    (1,'the rest in an email'),(1,'actually writing it'),(1,'the bookkeeping'),(2,'Finding someone to do them for')]
assert [s['pages'] for s in stories]==[
    {'home':'sign','pricing':'pricing','proposals':'sign','engagement-letters':'sign'},
    {'home':'sign','pricing':'pricing','outreach':'guide'},
    {'home':'sign','pricing':'pricing','fee-calculator':'quote'},
    {'home':'sign','pricing':'pricing','coverage':'find','first-client':'guide','more-clients':'guide','find-clients':'hero'}]
profiles=[
    ('copperbend','office','0142'), ('bluecup','hello','0153'),
    ('southbend','info','0168'), ('juniperlane','frontdesk','0116'),
    ('brightelm','hello','0187'), ('oakframe','office','0124'),
]
channels = [(0,1,2,3), (0,1,2), (0,2), (0,2,3), (1,2), (0,)]
methods=['Phone','Email','Website','Social presence']
def labels_for(i):
    return [methods[j] for j in channels[i]]
def values_for(i):
    domain,email,phone=profiles[i]
    values=['(512) 555-'+phone, f'{email}@{domain}.example', domain+'.example', 'Reported · No profile link']
    return [values[j] for j in channels[i]]
register='https://my.evisor.app/register'
def sample_cta(page, expected_href=register):
    action=page.locator('#starter + a[data-plan=free][data-cta=sample_local_preview]')
    expect(action).to_be_visible()
    expect(action).to_have_text('Preview businesses in my area')
    expect(action).to_have_attribute('href',expected_href)
    assert action.evaluate('a=>a.offsetHeight>=44 && a.scrollWidth<=a.clientWidth+1')
    idx=int(page.locator('#position').text_content().split()[0])-1
    industry=['plumbing','cafés','landscaping','dental practices','cleaning services','construction'][idx]
    expect(page.locator('#suggested .preview-note')).to_have_text([
        f'No card required. Open Find Clients and try {industry} near your ZIP code.',
        'One unlock reveals a business name and its available details. Compare plans'])
    expect(page.locator('#suggested [data-cta=sample_quote]')).to_have_attribute('href','#fee-calculator')
    assert not page.locator('#routes .social-signal :is(svg,a,button)').count()
    assert page.locator('#routes .social-signal strong').all_text_contents()==(['Social presence'] if 3 in channels[idx] else [])
    return action

engine=os.environ.get('ENGINE','chromium')
viewports=[(w,h,'reduce' if w in (320,768,1920) else 'no-preference') for w,h in
           [(320,720),(360,800),(375,812),(390,844),(414,896),(430,932),(768,1024),(1024,850),(1280,800),(1440,900),(1920,1080)]]
with sync_playwright() as p:
    browser=getattr(p,engine).launch()
    for width,height,motion in viewports:
        page=browser.new_page(viewport={'width':width,'height':height},reduced_motion=motion)
        page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
        page.set_default_timeout(6500)
        errors=[]
        page.on("response",lambda r:errors.append(r.url) if r.status >= 400 else None)
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.goto(base+'/?area=US-TX&utm_source=qa',wait_until='domcontentloaded')
        try:
            page.wait_for_function('window.__evLandingReady === true',timeout=10000)
        except Exception:
            print('PAGE ERRORS',errors,flush=True)
            raise
        assert page.title()=='Find and sign bookkeeping clients | Evisor'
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
        assert '$' not in page.locator('.hero').text_content()
        assert not page.locator('.billing-row :is(h2,h3)').count()
        assert page.locator('.release-plans .plan').count()==3
        assert page.locator('h1').count()==1
        assert page.evaluate("new Set(Array.from(document.querySelectorAll('[id]'),e=>e.id)).size === document.querySelectorAll('[id]').length")
        assert page.locator('a[href^="#"]').evaluate_all("links=>links.every(a=>document.getElementById(a.hash.slice(1)))")
        assert page.locator('#plan-free').evaluate("e=>e.getBoundingClientRect().bottom<document.querySelector('.release-plans').getBoundingClientRect().top")
        free=page.locator('#plan-free')
        expect(free.locator('.free-access-note')).to_contain_text('See which contact methods are listed')
        assert free.evaluate("e=>getComputedStyle(e).display==='grid'")
        if width>960:
            assert free.evaluate("e=>Math.abs(e.getBoundingClientRect().width-document.querySelector('.release-plans').getBoundingClientRect().width)<3 && e.getBoundingClientRect().width>e.getBoundingClientRect().height*2")
            assert free.evaluate("e=>e.querySelector('.free-identity').getBoundingClientRect().left<e.querySelector('.free-details').getBoundingClientRect().left && e.querySelector('.free-details').getBoundingClientRect().left<e.querySelector('.free-action-quiet').getBoundingClientRect().left")
        assert page.locator('.pricing .plan-name').all_text_contents()==['Free','Essentials','Growth','Firm']
        expect(page.locator('h1')).to_have_text('Find your next client. Know what to say.')
        assert page.evaluate('window.EVISOR_CONFIG.coverage.live.length')==51
        expect(page.locator('[data-location-status]')).to_have_text('Texas is covered.')
        assert page.locator('a[data-plan=free]').count()==7
        assert page.locator('a[data-plan=free]').evaluate_all("els=>els.every(e=>e.href==='https://my.evisor.app/register')")
        assert page.locator('a').evaluate_all("els=>els.filter(e=>e.textContent.toLowerCase().includes('start free')).every(e=>e.href==='https://my.evisor.app/register')")
        assert page.locator('[data-billing-opt=monthly]').get_attribute('aria-pressed')=='true'
        assert page.locator('.pricing [data-amt]').all_text_contents()==['$0','$39','$89','$179']
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.screenshot(path=str(screens/f'{width}-hero.png'))
        if width<=960:
            page.locator('#menu').click()
            expect(page.locator('#mobile-menu')).to_be_visible()
            page.keyboard.press('Escape')
            expect(page.locator('#menu')).to_be_focused()
            page.locator('#menu').click()
            page.locator('#mobile-menu a[href="#find"]').click()
            expect(page.locator('#mobile-menu')).to_be_hidden()
            expect(page.locator('#find-title')).to_be_in_viewport()
        pins = page.locator('.pins button')
        for idx, (domain, email, phone) in enumerate(profiles):
            pins.nth(idx).click()
            expect(pins.nth(idx)).to_have_attribute('aria-pressed','true')
            expect(page.locator('#reveal')).to_have_attribute('aria-expanded','false')
            expect(page.locator('[data-cta=sample_local_preview]')).to_be_hidden()
            labels=page.locator('#routes strong')
            assert labels.all_text_contents()==labels_for(idx)
            assert page.locator('#routes').text_content()==''.join(labels_for(idx))
            assert not page.locator('#routes bdi').count()
            page.locator('#reveal').click()
            expect(page.locator('#reveal')).to_have_attribute('aria-expanded','true')
            assert labels.all_text_contents()==labels_for(idx)
            values=page.locator('#routes bdi')
            assert values.all_text_contents()==values_for(idx)
            assert not page.locator('#routes a').count()
            assert values.evaluate_all('els=>els.every(e=>e.scrollWidth<=e.clientWidth+1 && e.offsetHeight>0)')
            # The toggle and the last field must remain visible without another scroll.
            expect(page.locator('#reveal'), f'{engine} {width}px sample {idx+1}').to_be_in_viewport()
            expect(values.last).to_be_in_viewport()
            expect(page.locator('#starter')).to_be_visible()
            sample_cta(page)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.locator('#next-example').click()
        expect(page.locator('#position')).to_have_text('1 of 6')
        page.locator('#prev-example').click()
        expect(page.locator('#position')).to_have_text('6 of 6')
        page.locator('#next-example').click()
        page.locator('[data-location-clear]').click()
        assert page.locator('[data-location-confirm]').is_hidden()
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
        page.locator('[data-cta=location_continue]').click()
        assert page.evaluate('location.hash')=='#pricing'
        expect(page.locator('#pricing-title')).to_be_in_viewport()
        expect(page.locator('[data-pricing-location]')).to_contain_text('New York')
        assert page.locator('#plan-free a').get_attribute('href')=='https://my.evisor.app/register'
        for key in ['starter','practice','firm']:
            assert page.locator('#plan-'+key+' a').get_attribute('href')=='https://my.evisor.app/register?plan='+key+'&billing=monthly'
        page.locator('#location-state').fill('DC')
        page.locator('#location-state').press('Enter')
        expect(page.locator('[data-location-status]')).to_have_text('District of Columbia is covered.')
        page.locator('[data-location-clear]').click()
        assert page.locator('[data-location-confirm]').is_hidden()
        assert page.locator('[data-pricing-location]').is_hidden()

        page.locator('[data-billing-opt=annual]').click()
        assert page.locator('.pricing [data-amt]').all_text_contents()==['$0','$29','$69','$139']
        for key,total in [('starter','$348'),('practice','$828'),('firm','$1,668')]:
            assert total+' billed yearly' in page.locator(f'#plan-{key} [data-billed]').inner_text()
            query=parse_qs(urlparse(page.locator(f'#plan-{key} a[data-plan]').get_attribute('href')).query)
            assert query=={'plan':[key],'billing':['annual']}
        page.locator('#pricing').evaluate("e=>e.scrollIntoView()")
        page.screenshot(path=str(screens/f'{width}-pricing.png'))
        page.locator('[data-billing-opt=monthly]').click()
        assert page.locator('.pricing [data-amt]').all_text_contents()==['$0','$39','$89','$179']
        assert parse_qs(urlparse(page.locator('#plan-practice a[data-plan]').get_attribute('href')).query)['billing']==['monthly']
        page.locator('.plan-matrix summary').click()
        assert '100 shared' in page.locator('.plan-matrix').inner_text()
        assert '3 each' in page.locator('.plan-matrix').inner_text()
        page.locator('.roi-disclosure summary').click()
        for amount in ['$4,800','$2,880','$828','$2,052']:
            assert amount in page.locator('[data-roi-out]').inner_text()
        page.locator('#asking summary').click()
        page.locator('[data-v4-persona-pick="2"]').click()
        expect(page.locator('[data-persona]').nth(2)).to_be_visible()
        page.locator('#after summary').click()
        page.locator('#complete').click()
        expect(page.locator('#progress')).to_contain_text('3 of 5')
        expect(page.locator('#review')).to_contain_text('$672')
        page.locator('#fee-hours').evaluate("(e)=>{e.value='10';e.dispatchEvent(new Event('input',{bubbles:true}))}")
        assert page.locator('[data-fee-hours-out]').inner_text()=='10'
        assert page.locator('[data-fee-total]').all_text_contents()==['$600','$600']
        page.locator('#sign-example').click()
        page.locator('#sign-example').click()
        expect(page.locator('#signature')).to_contain_text('Sample signature')
        expect(page.locator('#signature-mark')).to_be_visible()
        page.locator('#fee-rate').press('ArrowRight')
        expect(page.locator('#signature-mark')).to_be_hidden()
        assert page.locator('[data-fee-total]').all_text_contents()==['$660','$660']
        page.locator('#practice summary').click()
        page.locator('[data-lab-underquote]').click()
        assert page.locator('[data-lab-delta]').inner_text()=='+$12,000'
        page.locator('#contact summary').click()
        page.locator('[data-contact-submit]').click()
        expect(page.locator('#cf-name')).to_be_focused()
        expect(page.locator('[data-contact-status]')).to_contain_text('Please add')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not errors,errors
        page.close()
        print(f'PASS {engine} {width}x{height} {motion}',flush=True)
    # Local email examples must stay separate for each industry and work in limited webviews.
    email_page=browser.new_page(viewport={'width':320,'height':720})
    email_page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
    email_page.set_default_timeout(6000)
    for path in ('/', '/first-client/', '/outreach/'):
        email_page.goto(base+path)
        editor=email_page.locator('#email-draft')
        summary=email_page.locator('#email-example summary')
        copy=email_page.locator('#copy-email')
        assert editor.count()==1 and not editor.is_visible()
        if path=='/':
            email_page.locator('#reveal').click()
        summary.press('Enter')
        expect(editor).to_be_visible()
        email_page.wait_for_function("()=>{const t=document.querySelector('#email-draft');return t.scrollHeight<=t.clientHeight+1}")
        expect(email_page.locator('#hours-impact')).to_contain_text('$120')
        expect(email_page.locator('#hours-impact')).to_contain_text('$600')
        email_page.evaluate("""Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(Error())},configurable:true})""")
        editor.fill('Draft for this plumber only')
        copy.click()
        expect(email_page.locator('#email-status')).to_contain_text('selected text')
        assert editor.evaluate('e=>e.selectionStart===0 && e.selectionEnd===e.value.length')
        for i in range(1,7):
            email_page.locator('#next-example').click()
            if path=='/':
                email_page.locator('#reveal').click()
                summary.click()
            expect(editor).to_be_visible()
            if i==6:
                assert editor.input_value()=='Draft for this plumber only'
                break
            email_page.wait_for_function("()=>{const t=document.querySelector('#email-draft');return t.scrollHeight<=t.clientHeight+1}")
            assert editor.input_value().startswith('Subject: ' if 1 in channels[i] else 'Hi, this is [your name].')
            assert email_page.locator('#starter').text_content().strip('“”') in editor.input_value()
            assert email_page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        email_page.evaluate("""Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.emailCopy=value}},configurable:true})""")
        copy.click()
        expect(email_page.locator('#email-status')).to_have_text('Email copied.')
        assert email_page.evaluate('window.emailCopy')=='Draft for this plumber only'
        assert email_page.evaluate("""!JSON.stringify([history.state,localStorage,sessionStorage,window.dataLayer]).includes('Draft for this plumber only')""")
        editor.fill('')
        expect(copy).to_be_disabled()
    for width,height in [(360,800),(390,844),(430,932)]:
        email_page.set_viewport_size({'width':width,'height':height})
        email_page.goto(base+'/more-clients/')
        assert email_page.locator('.guide-picker button').evaluate_all('els=>new Set(els.map(e=>e.offsetTop)).size===1')
        email_page.goto(base+'/')
        email_page.evaluate("document.fonts.ready")
        link=email_page.locator('[data-cta=hero_more]')
        link.click()
        email_page.wait_for_url('**/#example')
        expect(email_page.locator('#reveal')).to_have_attribute('aria-expanded','true')
        action=email_page.locator('#suggested .btn')
        expect(action).to_be_in_viewport(ratio=0.99)
        expect(email_page.locator('#routes')).to_be_in_viewport(ratio=0.99)
        email_page.screenshot(path=str(screens/f'{width}-sample-open.png'))
        email_page.locator('#email-example summary').click()
        email_page.wait_for_function("()=>{const t=document.querySelector('#email-draft');return t.scrollHeight<=t.clientHeight+1}")
        email_page.locator('#email-example').screenshot(path=str(screens/f'{width}-editor.png'))
        assert email_page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    print(f'PASS {engine} one-tap mobile example, contacts and local CTA together',flush=True)
    email_page.goto(base+'/find-clients/')
    email_page.locator('[data-pick="5"]').click()
    expect(email_page.locator('#fit-angle')).to_contain_text('Save your unlock')
    expect(email_page.locator('#routes strong')).to_have_text(['Phone'])
    email_page.locator('#reveal').click()
    expect(email_page.locator('#email-example summary')).to_have_text('Practice a phone call')
    email_page.locator('[data-pick="0"]').click()
    expect(email_page.locator('#routes')).to_contain_text('Email')
    email_page.locator('#more-quote > summary').click()
    email_page.locator('.exact-fee summary').click()
    for key,value in [('hours','7.5'),('rate','63'),('buffer','12')]:
        email_page.locator('#exact-'+key).fill(value)
    expect(email_page.locator('[data-fee-total]')).to_have_text(['$529','$529'])
    email_page.locator('#exact-rate').fill('5')
    expect(email_page.locator('#numbers-help')).to_contain_text('last valid estimate')
    email_page.locator('#exact-rate').fill('63')
    email_page.locator('[data-use-fee]').click()
    expect(email_page.locator('#more-sign')).to_have_js_property('open', True)
    email_page.locator('#payroll').check()
    email_page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.scopeCopy=value}},configurable:true})")
    email_page.locator('#copy-scope').click()
    expect(email_page.locator('#scope-status')).to_have_text('Scope and fee copied.')
    assert 'payroll' in email_page.evaluate('window.scopeCopy') and '$529' in email_page.evaluate('window.scopeCopy')
    assert not email_page.locator('video').count()
    for suffix in ('', '-mobile'):
        path=base+'/assets/v4-release/find-clients-story'+suffix
        assert email_page.request.get(path+'.mp4').body()[4:8]==b'ftyp'
        assert email_page.request.get(path+'.webm').body()[:4]==bytes.fromhex('1a45dfa3')
    assert email_page.request.get(base+'/assets/v4-release/find-clients-story.vtt').text().startswith('WEBVTT')
    email_page.locator('#tour-toggle').click()
    email_page.wait_for_function("""() => {
        const video = document.querySelector('video');
        return (video && video.readyState >= 2) || document.querySelector('.tour-text').open;
    }""")
    if email_page.locator('video').count():
        expect(email_page.locator('video[controls] track[kind=captions]')).to_have_count(1)
        assert abs(email_page.locator('video').evaluate('v=>v.duration')-30)<0.2
        assert 'find-clients-story-mobile.' in email_page.locator('video').evaluate('v=>v.currentSrc')
        print('VIDEO loaded', engine, email_page.locator('video').evaluate('v=>v.currentSrc'), flush=True)
        email_page.locator('#tour-toggle').click()
    else:
        expect(email_page.locator('.tour-text p').first).to_be_visible()
        print('VIDEO native fallback', engine, flush=True)
    expect(email_page.locator('video')).to_have_count(0)
    email_page.locator('.tour-text').evaluate('el=>el.open=true')
    email_page.locator('#copy-bakery').click()
    expect(email_page.locator('#bakery-status')).to_have_text('Email copied.')
    assert '\n\nHi Emily,\n\n' in email_page.evaluate('window.scopeCopy')
    assert 'in-house only?' in email_page.evaluate('window.scopeCopy')
    # Keep the error path independent of the decoder cache for the successful run.
    blocked=browser.new_page(viewport={'width':1024,'height':768})
    rejected=[]
    def unavailable(route):
        url=route.request.url
        if not url.startswith(base+'/'):
            route.abort()
        elif url.endswith(('.mp4','.webm')):
            rejected.append(url)
            route.fulfill(status=404,content_type='text/plain',body='Video unavailable')
        else:
            route.continue_()
    blocked.route('**/*', unavailable)
    blocked.goto(base+'/')
    blocked.locator('#tour-toggle').click()
    expect(blocked.locator('.tour-text p').first).to_be_visible(timeout=12000)
    expect(blocked.locator('#tour-toggle')).to_have_attribute('aria-expanded','false')
    expect(blocked.locator('video')).to_have_count(0)
    print('VIDEO missing file fallback',engine,rejected,flush=True)
    blocked.close()
    for path, target in [('outreach/', 'plan-starter'), ('pricing/', 'sources'), ('proposals/', 'practice'), ('fee-calculator/', 'watch')]:
        email_page.goto(base+'/'+path+'#'+target)
        expect(email_page.locator('#'+target)).to_be_in_viewport()
    print('PASS contractor choice, custom amounts, payroll scope copy and tutorial',flush=True)
    email_page.close()
    print(f'PASS {engine} per-business drafts, mobile width, copy, fallback and fee impact',flush=True)
    # iPhone-style touch context, not just a narrow desktop viewport.
    device=dict(p.devices['iPhone 13'])
    device.pop('default_browser_type',None)
    if engine=='firefox':
        device.pop('is_mobile',None)
    touch=browser.new_page(**device)
    touch.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
    touch.goto(base+'/',wait_until='domcontentloaded')
    touch.wait_for_function('window.__evLandingReady === true')
    touch.locator('#menu').tap()
    touch.locator('#mobile-menu a[href="#find"]').tap()
    state=touch.locator('#location-state')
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
    touch.locator('[data-cta=location_continue]').tap()
    assert touch.evaluate('location.hash')=='#pricing'
    expect(touch.locator('[data-pricing-location]')).to_contain_text('New Mexico')
    touch.locator('#next-example').tap()
    expect(touch.locator('#position')).to_have_text('2 of 6')
    touch.locator('#reveal').tap()
    expect(touch.locator('#routes')).to_contain_text('bluecup.example')
    expect(touch.locator('#routes bdi').last).to_have_text('bluecup.example')
    expect(touch.locator('#routes bdi').last).to_be_in_viewport()
    sample_cta(touch)
    touch.locator('#reveal').tap()
    expect(touch.locator('#suggested')).to_be_hidden()
    touch.get_by_role('button',name='Next story').tap()
    expect(touch.locator('.story:visible .byline strong')).to_have_text('Julian Reyes')
    touch.goto(base+'/outreach/')
    touch.locator('[data-sample="1"]').tap()
    expect(touch.locator('#question')).to_contain_text('processing fees')
    touch.locator('.answer .jump').tap()
    expect(touch.locator('#business')).to_have_text('Neighborhood café')
    touch.go_back()
    expect(touch.locator('#question')).to_contain_text('processing fees')
    touch.close()
    print(f'PASS {engine} iPhone touch, blur-before-touchend, scroll gesture and CTA',flush=True)
    page=browser.new_page(viewport={'width':390,'height':844},java_script_enabled=False)
    page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else route.abort())
    page.goto(base+'/',wait_until='domcontentloaded')
    assert page.locator('.pricing .plan-name').all_text_contents()==['Free','Essentials','Growth','Firm']
    assert page.locator('.pricing [data-amt]').all_text_contents()==['$0','$39','$89','$179']
    assert 'billing=monthly' in page.locator('#plan-starter a[data-plan]').get_attribute('href')
    assert '$348' in page.locator('#plan-starter').inner_text()
    assert 'See which contact methods are listed' in page.locator('#plan-free').inner_text()
    expect(page.locator('.billing')).to_be_hidden()
    coverage=page.locator('#coverage')
    coverage.scroll_into_view_if_needed()
    expect(coverage).to_be_visible()
    expect(coverage).to_be_in_viewport()
    expect(coverage).to_contain_text('all 50 states and DC')
    expect(page.locator('[data-location-ui]')).to_be_hidden()
    for link in page.locator('a[data-plan=free]').all():
        assert link.get_attribute('href')=='https://my.evisor.app/register'
    assert page.locator('a[href$=".mp4"]').count()==0
    assert page.locator('video').count()==0
    assert page.locator('#routes span').all_text_contents()==methods
    expect(page.locator('[data-stories] .story:visible')).to_have_count(sum('home' in s['pages'] for s in stories))
    assert not page.locator('.story-nav:visible').count()
    print('PASS no-JavaScript',flush=True)
    page.close()

    page=browser.new_page(viewport={'width':360,'height':780})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    external=[]
    def offline(route):
        if route.request.url.startswith(base+'/'):
            route.continue_()
        else:
            external.append(route.request.url)
            route.abort()
    media=[]
    page.on('request',lambda r: media.append(r.url) if r.url.endswith(('.mp4','.webm')) else None)
    page.route('**/*',offline)
    page.goto(base+'/find-clients/?utm_source=facebook&utm_medium=dm&utm_campaign=find-clients')
    page.locator('#reveal').click()
    sample_cta(page)
    page.locator('[data-consent=denied]').click()
    page.evaluate("document.addEventListener('click',e=>e.preventDefault(),{once:true})")
    sample_cta(page).click()
    assert not external and not page.evaluate('!!window.gtag')
    page.evaluate("localStorage.clear()")
    page.goto(base+'/?utm_source=facebook&utm_campaign=pricing&utm_content=privatecheck%40example.org&fbclid=invalid#fee-calculator')
    expect(page.locator('#fee-hours')).to_be_in_viewport()
    assert not external and not page.evaluate('!!window.gtag')
    page.locator('[data-consent=granted]').click()
    page.wait_for_function("window.EvisorConsent.get()==='granted'")
    page.locator('#reveal').click()
    assert len(external)==1 and external[0].startswith('https://www.googletagmanager.com/gtag/js')
    assert page.locator('.hero [data-cta=hero][data-plan]').get_attribute('href')=='https://my.evisor.app/register?utm_source=facebook&utm_campaign=pricing'
    page.evaluate("""() => {
        document.addEventListener('click', e=>e.preventDefault(),{once:true});
        document.querySelector('[data-cta=preview]').click();
    }""")
    assert not media,media
    assert page.evaluate("dataLayer.some(x=>x[1]==='cta_click' && x[2].after_demo===true)")

    payload=page.evaluate('JSON.stringify(window.dataLayer)')
    assert all(x in payload for x in ('page_view','demo_interaction','preview_entry','registration_entry','app_handoff'))
    assert all(x not in payload for x in ('privatecheck','fbclid','purchase','signup_completed'))
    page.locator('[data-cookie-settings]').click()
    page.locator('[data-consent=denied]').click()
    before=page.evaluate('window.dataLayer.length')
    page.locator('#reveal').click()
    assert page.evaluate('window.dataLayer.length')==before
    assert page.locator('.hero [data-cta=hero][data-plan]').get_attribute('href')=='https://my.evisor.app/register'
    entries=json.loads((root/'tests/campaigns.json').read_text())
    for slug,cfg in entries.items():
        path='/' if slug=='home' else '/'+slug+'/'
        res=page.goto(base+path)
        assert res.status==200 and not res.request.redirected_from
        assert page.title()==cfg['title']
        expect(page.locator('#founder')).to_contain_text('Built by Grewal')
        assert 'Sukhraj' not in page.content()
        assert '54-second' not in page.content()
        assert page.locator('#tour-toggle img').get_attribute('src')=='/assets/v4-release/find-clients-story.jpg'
        canonical='https://evisor.app'+path
        assert page.locator('link[rel=canonical]').get_attribute('href')==canonical
        assert page.locator('meta[property="og:url"]').get_attribute('content')==canonical
        assert ('noindex' in page.locator('meta[name=robots]').get_attribute('content'))==(slug!='home')
        assert page.locator('h1').count()==1
        assert page.locator('main section').first.get_attribute('data-section')==cfg.get('section','hero')
        assert page.locator('a[href^="#"]').evaluate_all("links=>links.every(a=>document.getElementById(a.hash.slice(1)))")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert page.locator('a[data-plan=free]').evaluate_all("els=>els.length===7 && els.every(e=>e.href==='https://my.evisor.app/register')")
        assert not page.locator('#clips,#viewer,video,[data-video],a[href$=".mp4"]').count()
        expected=[s for s in stories if slug in s['pages']]
        assert page.locator('[data-stories] .story').count()==len(expected)
        if slug=='home':
            assert page.locator('section[data-stories] + section#pricing').count()==1
        assert page.locator('link[href*="stories.css"]').count()==int(bool(expected))
        multiple=len(expected)>1 and len({s['pages'][slug] for s in expected})==1
        assert page.locator('#mobile-menu a[href="#stories"]').count()==int(multiple)
        interactive=any('clip' in s for s in expected)
        for group in page.locator('[data-stories]').all():
            section=group.evaluate("s=>s.previousElementSibling.closest('aside')?.previousElementSibling.dataset.section || s.previousElementSibling.dataset.section")
            group_items=[s for s in expected if s['pages'][slug]==section]
            assert group_items
            nav=group.locator('.story-nav')
            assert nav.count()==int(len(group_items)>1)
            interactive |= len(group_items)>1
            current=group.locator('.story:visible')
            page.evaluate('document.fonts.ready')
            initial_height=group.evaluate('s=>s.offsetHeight')
            for idx,record in enumerate(group_items):
                if idx:
                    nav.get_by_role('button',name='Next story').click()
                expect(current).to_have_count(1)
                assert group.evaluate('s=>s.offsetHeight')==initial_height,(slug,idx)
                if len(group_items)>1:
                    expect(nav.locator('[role=status]')).to_contain_text(f'{idx+1} of {len(group_items)}')
                expect(current.locator('h3')).to_have_text(record['context'])
                expect(current.locator('.byline strong')).to_have_text(record['credit'])
                if 'statement' in record:
                    assert current.locator('.story-statement').text_content()==record['statement']
                    lead=current.locator('.story-lead')
                    expect(lead).to_be_visible()
                    assert record['statement'].startswith(lead.inner_text())
                    assert lead.text_content().count('.')==record['leadSentences']
                    if 'emphasis' in record:
                        expect(lead.locator('em')).to_have_text(record['emphasis'])
                    expect(current.locator('.story-note')).to_have_count(0)
                    expect(current).not_to_contain_text('Written by Evisor with customer approval.')
                    expect(current).not_to_contain_text('AI-edited portrait.')
                    assert not current.locator('blockquote').count()
                if 'portrait' in record:
                    frame=current.locator('.story-portrait')
                    dimensions='el=>[el.offsetWidth,el.offsetHeight]'
                    size=frame.evaluate(dimensions)
                    assert size==[64,64], (slug, size)
                    photo=frame.locator('img')
                    assert photo.get_attribute('src')=='/assets/v4-release/stories/'+record['portrait']
                    assert photo.get_attribute('loading')=='lazy'
                    photo.scroll_into_view_if_needed()
                    # A lazy image can enter the viewport one frame before the browser
                    # starts its request. Firefox rejects decode() in that interval.
                    page.wait_for_function('img=>img.complete && img.naturalWidth>0',
                                           arg=photo.element_handle(), timeout=6500)
                    assert photo.evaluate('async img=>{await img.decode();return img.naturalWidth>0}')
                    assert frame.evaluate(dimensions)==size, slug
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            if len(group_items)>1:
                button=nav.get_by_role('button',name='Next story')
                button.press('ArrowRight')
                expect(current.locator('h3')).to_have_text(group_items[0]['context'])
                button.press('ArrowLeft')
                expect(current.locator('h3')).to_have_text(group_items[-1]['context'])
                expect(button).to_be_focused()
        assert page.locator('script[src*="stories.js"]').count()==int(interactive)
        assert page.locator('.resource-links a').count()==9
        if slug in ('pricing','proposals','engagement-letters','fee-calculator'):
            expect(page.locator('#reveal')).to_be_hidden()
            page.locator('#more-discovery > summary').click()
            expect(page.locator('#reveal')).to_be_visible()
        expect(page.locator('#watch #reveal span')).to_have_text('Show sample details')
        assert page.locator('header a[href="#watch"]').count()==0
        assert 'No credit used' in page.locator('.demo-action').inner_text()
        assert page.locator('#routes strong').all_text_contents()==methods
        assert 'phone number, email address, website or social media presence' in page.locator('#find').text_content()
        assert page.evaluate("!document.body.innerText.includes('Playback unavailable')")
        for idx in range(len(profiles)):
            expect(page.locator('#suggested')).to_be_hidden()
            assert page.locator('#routes strong').all_text_contents()==labels_for(idx)
            assert not page.locator('#routes bdi').count()
            page.locator('#reveal').click()
            assert page.locator('#routes bdi').all_text_contents()==values_for(idx)
            sample_cta(page)
            page.locator('#next-example').click()
        expect(page.locator('#position')).to_have_text('1 of 6')
        expect(page.locator('#suggested')).to_be_hidden()
        if cfg.get('section')=='guide':
            page.locator('[data-sample="4"]').click()
            expect(page.locator('#business')).to_have_text('Cleaning service')
            expect(page.locator('#question')).to_contain_text('Cleaning services' if slug=='more-clients' else 'regular job')
            if slug=='first-client':
                expect(page.locator('#why')).to_contain_text('weekly visits')
            if slug=='outreach':
                page.locator('.compare-opening summary').click()
                expect(page.locator('#other-question')).to_be_visible()
                expect(page.locator('#other-trade')).to_have_text('Plumbing contractor')
                page.locator('[data-sample="0"]').click()
                expect(page.locator('#other-trade')).to_have_text('Neighborhood café')
            if slug!='more-clients':
                page.evaluate("""Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(Error())}, configurable:true})""")
                page.locator('#copy-question').click()
                expect(page.locator('#copy-status')).to_contain_text('selected question')
                page.evaluate("""Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copy=text}}, configurable:true})""")
                page.locator('#copy-question').click()
                expect(page.locator('#copy-status')).to_have_text('Question copied.')
                assert page.evaluate("window.copy===document.querySelector('#question').innerText")
        if slug=='fee-calculator':
            page.locator('#fee-hours').press('ArrowRight')
            page.locator('[data-use-fee]').click()
            expect(page.locator('.letter [data-fee-total]')).to_have_text('$540')
            page.go_back()
            expect(page.locator('.calculator [data-fee-total]')).to_have_text('$540')
        if slug=='proposals':
            page.locator('#payroll').check()
            expect(page.locator('#included')).to_contain_text('payroll')
            expect(page.locator('#separate')).to_contain_text('cleanup')
            page.locator('#sign-example').click()
            expect(page.locator('#included')).to_contain_text('payroll')
        if slug=='engagement-letters':
            expect(page.locator('[data-document=letter]')).to_have_attribute('aria-pressed','true')
        image=page.locator('meta[property="og:image"]').get_attribute('content')
        assert image==page.locator('meta[name="twitter:image"]').get_attribute('content')
        assert image.endswith('/'+slug+'-'+cfg['cardVersion']+'.jpg')
        assert page.evaluate('''async src=>{const i=new Image();i.src=src;await i.decode();return i.naturalWidth===1200 && i.naturalHeight===630}''',urlparse(image).path)
    print(f'PASS {engine} approved stories and {len(entries)*len(profiles)} sample states',flush=True)
    for slug in entries:
        path='/' if slug=='home' else '/'+slug+'/'
        tags='?utm_source=facebook&utm_medium=dm&utm_campaign='+slug
        page.goto(base+path+tags+'&fbclid=ignore&name=privatecheck')
        link=page.locator('header [data-plan=free]')
        assert link.get_attribute('href')==register
        if page.locator('#more-discovery').count():
            page.locator('#more-discovery > summary').click()
        toggle=page.locator('#reveal')
        toggle.press('Enter')
        action=sample_cta(page)
        assert not page.evaluate('!!window.gtag')
        page.locator('[data-cookie-settings]').click()
        page.locator('[data-consent=granted]').click()
        assert link.get_attribute('href')==register+tags
        assert page.evaluate("dataLayer.filter(e=>e[1]==='landing_context').map(e=>e[2].entry)")==[path]
        toggle.press('Enter')
        expect(action).to_be_hidden()
        toggle.press('Enter')
        page.keyboard.press('Tab')
        expect(action).to_be_focused()
        sample_cta(page,register+tags)
        # Intercept navigation locally and inspect the queue with the GA script blocked.
        page.evaluate("document.addEventListener('click',e=>e.preventDefault(),{once:true})")
        action.click()
        events=page.evaluate("dataLayer.filter(x=>x[0]==='event').map(x=>[x[1],x[2]])")
        assert [e['action'] for name,e in events if name=='demo_interaction']==['sample_reset','sample_unlock']
        for name in ['cta_click','preview_entry','registration_entry','app_handoff']:
            matches=[e for kind,e in events if kind==name]
            assert len(matches)==1,(slug,name,matches)
            event=matches[0]
            assert (event['cta_id'],event['entry'],event['plan'],event['billing'])==('sample_local_preview',path,'free','')
            if name=='cta_click':
                assert event['after_demo'] is True
        assert all(x not in json.dumps(events) for x in ('privatecheck','fbclid','78704','signup_completed','purchase'))
        page.locator('#suggested .preview-note a[href="#pricing"]').click()
        expect(page.locator('#pricing-title')).to_be_in_viewport()
        if page.locator('#more-plans').count():
            expect(page.locator('#more-plans')).to_have_js_property('open', True)
        page.locator('[data-billing-opt=annual]').click()
        query=parse_qs(urlparse(page.locator('#plan-starter a').get_attribute('href')).query)
        assert query=={'utm_source':['facebook'],'utm_medium':['dm'],'utm_campaign':[slug],'plan':['starter'],'billing':['annual']}
        page.locator('[data-cookie-settings]').click()
        page.locator('[data-consent=denied]').click()
        assert link.get_attribute('href')==register and action.get_attribute('href')==register
        before=page.evaluate('dataLayer.length')
        page.evaluate("document.addEventListener('click',e=>e.preventDefault(),{once:true})")
        action.click()
        assert page.evaluate('dataLayer.length')==before
    print(f'PASS {engine} single preview handoff and consent on {len(entries)} paths',flush=True)
    if sum('home' in s['pages'] for s in stories)>1:
        page.goto(base+'/')
        if page.locator('#menu').is_visible():
            page.locator('#menu').click()
        page.locator('#mobile-menu a[href="#stories"]').click()
        expect(page).to_have_url(base+'/#stories')
        expect(page.locator('#stories')).to_be_in_viewport()
        next_story=page.get_by_role('button',name='Next story')
        next_story.click()
        assert not page.evaluate('!!window.gtag')
        page.locator('[data-cookie-settings]').click()
        page.locator('[data-consent=granted]').click()
        next_story.click()
        changes=page.evaluate("dataLayer.filter(e=>e[1]==='story_change').map(e=>e[2])")
        assert len(changes)==1 and changes[0]['direction']=='next'
        assert all(s['credit'] not in json.dumps(changes) for s in stories)
        page.locator('[data-cookie-settings]').click()
        page.locator('[data-consent=denied]').click()
        next_story.click()
        assert page.evaluate("dataLayer.filter(e=>e[1]==='story_change').length")==1
    assert not media
    assert not errors, errors
    print('PASS stories, portraits, keyboard, consent and no media requests',flush=True)
    print('PASS campaign entry, CTA and card parity',flush=True)
    for target in ['watch','example','find','quote','fee-calculator','sign','pricing','coverage','outreach','after','journey','practice','asking','plan-free','contact']:
        page.goto(base+'/#'+target)
        expect(page.locator('#'+target)).to_be_in_viewport()
        if target in ['outreach','after','journey','practice','asking','contact']:
            expect(page.locator('#'+target)).to_have_attribute('open','')
    for angle,anchor in [('new','find'),('referrals','find'),('leads','find'),('pricing','fee-calculator'),('signing','sign'),('book','after'),('firm','plan-firm'),('elsewhere','fee-calculator')]:
        page.goto(base+'/?angle='+angle)
        expect(page.locator('.hero .jump')).to_have_attribute('href','#'+anchor)
        assert page.locator('.pricing [data-amt]').all_text_contents()==['$0','$39','$89','$179']
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    print('PASS consent, handoff, campaign variants and deep links',flush=True)
    page.close()
    browser.close()
server.shutdown()
