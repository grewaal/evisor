"""Reproducible phone, desktop, zoom and mobile lab review for the release branch."""
from functools import partial
import gzip
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
screens = root / "qa-screens" / "resources"
screens.mkdir(exist_ok=True, parents=True)
entries = json.loads((root / "tests/campaigns.json").read_text())


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = Path(self.translate_path(self.path))
        if path.is_dir():
            path = path / 'index.html'
        if path.is_file() and path.suffix in ('.js', '.html', '.css', '.svg'):
            data = gzip.compress(path.read_bytes())
            self.send_response(200)
            self.send_header('Content-Type', self.guess_type(str(path)))
            self.send_header('Content-Encoding', 'gzip')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()


def bench(browser):
    for i in range(3):
        p = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        p.add_init_script("""window.lab={lcp:0,cls:0};
          new PerformanceObserver(list=>list.getEntries().forEach(e=>lab.lcp=e.startTime))
            .observe({type:'largest-contentful-paint',buffered:true});
          new PerformanceObserver(list=>list.getEntries().forEach(e=>{if(!e.hadRecentInput)lab.cls+=e.value}))
            .observe({type:'layout-shift',buffered:true});""")
        session = p.context.new_cdp_session(p)
        session.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        session.send('Network.enable')
        session.send('Network.emulateNetworkConditions',
                     dict(offline=False, latency=100, downloadThroughput=200000, uploadThroughput=90000))
        p.goto(base + '/')
        p.wait_for_timeout(1700)
        print('MOBILE LAB', p.evaluate("""({...lab,bytes:performance.getEntriesByType('resource')
             .reduce((s,e)=>s+e.transferSize,performance.getEntriesByType('navigation')[0].transferSize)})"""))
        p.close()


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as api:
        browser = api.chromium.launch()
        findings = []
        bench(browser)
        p = browser.new_page(viewport=dict(width=1200,height=630))
        for slug in entries:
            p.goto(base+'/tests/cards.html?'+slug)
            p.wait_for_selector('body[data-ready]',timeout=3500)
            version = entries[slug].get('cardVersion', 'v4')
            p.screenshot(path=str(screens/f'{slug}-{version}.jpg'),type="jpeg",quality=93)
            print("ART",slug,p.evaluate("document.querySelector('h1').getBoundingClientRect().width"))
        p.close()
        for width, height in [(390,844),(430,932),(360,800),(1440,920),(320,720),(640,450)]:
            p = browser.new_page(viewport=dict(width=width,height=height),has_touch=width<500)
            errors = []
            p.on('pageerror',lambda err:errors.append(str(err)))
            for slug in entries:
                path = '' if slug=='home' else slug+'/'
                p.goto(base + '/' + path)
                p.evaluate('document.fonts.ready')
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), (slug,width)
                if width==390 and os.getenv('AXE_PATH'):
                    p.add_script_tag(path=os.environ['AXE_PATH'])
                    issues = p.evaluate("""async()=> (await axe.run({runOnly:{type:'tag', values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}})).violations.map(e=>[e.id,e.nodes.slice(0,3).map(n=>n.target)])""")
                    print('AXE',slug,issues)
                    if issues:
                        errors.append([slug,issues])
                # 1280 × 900 at 200% browser zoom has a 640 × 450 CSS viewport.
                if width == 640 and slug in ('home','find-clients'):
                    p.locator('#reveal').click()
                    action = p.locator('#suggested .btn')
                    action.scroll_into_view_if_needed()
                    assert action.is_visible() and action.bounding_box()['height'] >= 44
                    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                    p.screenshot(path=str(screens/f'zoom-{slug}.jpg'),type='jpeg',quality=92)
                if width != 640:
                    p.screenshot(path=str(screens/f'{width}-{slug}.jpg'),type="jpeg", quality=91)
                if width in (360,390):
                    target = {
                        'home': '.hero a[href="#example"]', 'find-clients': '#reveal',
                        'fee-calculator': '#fee-hours', 'coverage': '#location-state',
                        'proposals': '.scope-choice', 'engagement-letters': '#sign-example',
                        'pricing': '#plan-free a',
                    }.get(slug, '[data-sample="0"]')
                    assert p.locator('#cookie-consent').is_visible()
                    for selector in ['h1', target]:
                        box = p.locator(selector).bounding_box()
                        assert box and 0 <= box['y'] and box['y'] + box['height'] <= height, (slug, width, selector, box)
                    print('FIRST ACTION',width,slug,target,round(box['y'] + box['height']))
                if slug == 'find-clients' and width in (320,360,390,430,1440):
                    profile = p.locator('#watch')
                    for state in ['preview', 'details']:
                        if state == 'details':
                            p.locator('#reveal').click()
                        profile.evaluate("el=>el.scrollIntoView({block:'start'})")
                        profile.screenshot(path=str(screens/f'contacts-{width}-{state}.jpg'),type='jpeg',quality=92)
                if width == 390 and slug in ('find-clients','first-client','more-clients','coverage'):
                    story = p.locator('[data-stories]')
                    story.scroll_into_view_if_needed()
                    story.locator('.story-portrait img').evaluate("i=>i.decode()")
                    story.screenshot(path=str(screens/f'sarah-{slug}.jpg'), type='jpeg',quality=92)
                if slug == 'home' and width in (320,360,390,430,1440):
                    for group in p.locator('[data-stories]').all():
                        height_before = group.evaluate('el=>el.offsetHeight')
                        for index in range(group.locator('.story').count()):
                            if index:
                                group.get_by_role('button', name='Next story').click()
                            group.evaluate("el=>el.scrollIntoView({block:'start'})")
                            active = group.locator('.story:visible')
                            active.evaluate("el=>Promise.all([...el.querySelectorAll('img')].map(i=>i.decode()))")
                            for phrase in active.locator('.short-phrase').all():
                                assert phrase.evaluate('''el=>{
                                    const range=document.createRange();
                                    range.selectNodeContents(el);
                                    return range.getClientRects().length===1;
                                }'''), (width,index)
                            if active.locator('.story-portrait').count():
                                size = active.locator('.story-portrait').evaluate('el=>[el.offsetWidth,el.offsetHeight]')
                                assert size == ([64,64] if width <= 740 else [88,88]), (width, index, size)
                            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                            assert group.evaluate('el=>el.offsetHeight') == height_before, (width,index)
                            group.screenshot(path=str(screens/f'story-{width}-{index+1}.jpg'), type='jpeg',quality=92)
            if errors: print('REVIEW',errors)
            findings.extend(errors)
            p.close()
        browser.close()
        assert not findings, findings
    server.shutdown()
