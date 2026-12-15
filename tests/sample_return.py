"""Cross-origin Back regression. The second server is an inert local document."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import threading
from playwright.sync_api import sync_playwright, expect


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == '/register':
            self.send_response(200)
            self.send_header('Content-Type', 'text/html')
            self.end_headers()
            self.wfile.write(b'<h1>Local registration fixture</h1>')
        else:
            super().do_GET()


def origin():
    handler = partial(Static, directory=str(Path(__file__).resolve().parents[1]))
    server = ThreadingHTTPServer(('127.0.0.1',0),handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return 'http://127.0.0.1:'+str(server.server_port)


site = origin()
registration = origin()+'/register'
engine = os.environ.get('ENGINE','chromium')
snapshot = """()=>['#position','#business','#where','#reason','#routes','#route-label',
  '#question','#starter','#why','#reveal','.pins [aria-pressed=true]','[data-sample][aria-pressed=true]']
  .map(s=>{
    const el=document.querySelector(s);
    return el && [el.textContent,el.getAttribute('aria-pressed'),el.getAttribute('aria-label'),
      el.getAttribute('aria-expanded'),el.dataset.sample,el.querySelector('use')?.getAttribute('href')];
  })"""
events = """()=> (window.dataLayer || []).filter(e=>e[1]==='app_handoff' ||
  (e[1]==='demo_interaction' && e[2].action==='sample_unlock')).map(e=>e[1])"""


def same_sample(page, expected):
    current=page.evaluate(snapshot)
    changes=[(i,a,b) for i,(a,b) in enumerate(zip(expected,current)) if a!=b]
    assert not changes,(engine,page.url,changes,page.evaluate("history.state"))


def round_trip(page, link, key=False):
    url = page.url
    before = page.evaluate(snapshot)
    offset = page.evaluate('scrollY')
    assert link.get_attribute('href')=='https://my.evisor.app/register'
    link.evaluate('(a,dest)=>a.href=dest',registration)
    if key:
        link.press('Enter')
    else:
        link.tap()
    page.wait_for_url(registration)
    page.go_back(wait_until='commit')
    expect(page).to_have_url(url)
    expect(page.locator('#position')).to_be_visible()
    page.evaluate('document.fonts.ready')
    same_sample(page,before)
    assert page.evaluate(events) in ([],['demo_interaction','app_handoff'])
    return offset


with sync_playwright() as p:
    # Permit rather than force BFCache. A separate reload below always recreates the document.
    opts = {'ignore_default_args':['--disable-back-forward-cache']} if engine=='chromium' else {}
    with getattr(p,engine).launch(**opts) as browser:
        ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce')
        ctx.add_init_script("""window.restored=false;
          window.visits=[history.state];
          addEventListener('pageshow',e=>{window.restored=e.persisted;window.visits.push(history.state)});
          addEventListener('popstate',e=>window.visits.push(e.state))""")
        page=ctx.new_page()
        page.set_default_timeout(7000)
        persisted=0
        for path in ('outreach/','first-client/','more-clients/','find-clients/',''):
            guide=path not in ('find-clients/','')
            for idx in ([1,4] if guide else range(6)):
                page.goto(site+'/'+path+'?utm_source=facebook')
                if page.locator('[data-consent=denied]').is_visible():
                    page.locator('[data-consent=denied]').tap()
                if guide:
                    page.locator(f'[data-sample="{idx}"]').tap()
                    page.locator('.answer .jump').tap()
                    page.wait_for_url(site+'/'+path+'?utm_source=facebook#example')
                else:
                    page.locator('.pins button').nth(idx).tap()
                toggle=page.locator('#reveal')
                expect(page.locator('#position')).to_have_text(f'{idx+1} of 6')
                if idx==1:
                    expect(page.locator('#business')).to_have_text('Neighborhood café')
                toggle.tap()
                action=page.locator('[data-cta=sample_local_preview]')
                action.scroll_into_view_if_needed()
                expect(action).to_be_in_viewport()
                state=page.evaluate(snapshot)
                old_url=page.url
                print('CHECK',engine,path,idx,flush=True)
                round_trip(page,action)
                persisted+=int(page.evaluate('window.restored'))
                expect(action).to_be_in_viewport()
                if idx==1:
                    expect(page.locator('#business')).to_have_text('Blue Cup Café')
                    expect(page.locator('#starter')).to_contain_text('processing fees')
                if guide and idx==1:
                    page.go_forward(wait_until='commit')
                    page.wait_for_url(registration)
                    page.go_back(wait_until='commit')
                    expect(page).to_have_url(old_url)
                    expect(page.locator('#reveal')).to_have_attribute('aria-expanded','true')
                    same_sample(page,state)
                    page.evaluate('document.fonts.ready')
                    assert page.evaluate('history.state.evisorSample.selected')==idx
                    with page.expect_navigation(wait_until='load'):
                        page.evaluate('location.reload()')
                    page.wait_for_function('window.visits.length>1')
                    print('RELOAD',engine,page.evaluate('window.visits'),flush=True)
                    same_sample(page,state)
                    other=ctx.new_page()
                    other.goto(old_url)
                    expect(other.locator('#position')).to_have_text('1 of 6')
                    expect(other.locator('#suggested')).to_be_hidden()
                    other.close()
                toggle.tap()
                expect(action).to_be_hidden()
                if idx==1:
                    round_trip(page,page.locator('header [data-plan=free]'),True)
                    expect(action).to_be_hidden()
                    expect(toggle).to_have_attribute('aria-expanded','false')
        print('PASS',engine,'18 cross-origin returns, persisted pageshow',persisted,flush=True)
        ctx.close()

        for mode in ('blocked','granted'):
            ctx=browser.new_context(viewport={'width':1280,'height':800},reduced_motion='reduce')
            ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:') else r.abort())
            if mode=='blocked':
                ctx.add_init_script("""for(const key of ['localStorage','sessionStorage'])
                  Object.defineProperty(window,key,{get(){throw new Error('unavailable')}})""")
            page=ctx.new_page()
            page.goto(site+'/outreach/')
            if mode=='granted':
                page.locator('[data-consent=granted]').click()
            page.evaluate("history.replaceState({unrelated:3},'')")
            page.locator('[data-sample="4"]').press('Enter')
            assert page.evaluate('history.state.unrelated')==3
            page.locator('.answer .jump').press('Enter')
            page.wait_for_url('**/#example')
            page.locator('#reveal').press('Enter')
            page.keyboard.press('Tab')
            action=page.locator('[data-cta=sample_local_preview]')
            expect(action).to_be_focused()
            round_trip(page,action,True)
            expect(page.locator('#business')).to_have_text('Bright Elm Cleaning')
            page.reload()
            assert page.evaluate(events)==[]
            page.evaluate("history.replaceState({evisorSample:{version:1,selected:99,opened:true}},'')")
            page.reload()
            expect(page.locator('#position')).to_have_text('1 of 6')
            expect(page.locator('#suggested')).to_be_hidden()
            ctx.close()
        print('PASS',engine,'keyboard, state validation, consent, blocked storage and analytics',flush=True)
