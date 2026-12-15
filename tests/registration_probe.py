"""Read-only public probes. No identifiers, account creation, storage inspection or submissions."""
import json
from playwright.sync_api import sync_playwright

# Use browser epoch timestamps across origins. Probe real hit targets after layout.
PROBE = """(() => {
  const perf = performance;
  window.journey = {tasks: [], start: perf.timeOrigin};
  if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    new PerformanceObserver(l=>l.getEntries().forEach(e=>journey.tasks.push([e.startTime,e.duration])))
      .observe({type:'longtask', buffered:true});
  }
  if (location.pathname !== '/register') return;
  const hit = el => {
    const r = el.getBoundingClientRect();
    return !el.disabled && r.width > 0 && r.height > 0 &&
      el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  };
  function probe() {
    const email = document.querySelector('input[type=email]');
    const google = document.querySelector('[data-testid=register-google-btn]');
    const form = document.querySelector('form');
    if (email && google && form && !email.readOnly && /free/i.test(document.body.innerText)) {
      if (!journey.form) journey.form = perf.now();
      if (hit(email) && hit(google)) {
        journey.ready = perf.now();
        return;
      }
    }
    requestAnimationFrame(probe);
  }
  requestAnimationFrame(probe);
})()"""

TIMING = """() => {
  const n=performance.getEntriesByType('navigation')[0], j=window.journey;
  const fields=['redirectCount','redirectStart','redirectEnd','domainLookupStart','domainLookupEnd',
    'connectStart','secureConnectionStart','connectEnd','requestStart','responseStart','responseEnd',
    'domInteractive','domContentLoadedEventEnd','transferSize'];
  return {...j, nav:Object.fromEntries(fields.map(f=>[f,n[f]])),
    files:performance.getEntriesByType('resource').filter(r=>r.startTime<=(j.ready||j.form)+100)
      .map(r=>{let u=new URL(r.name); return [u.origin===location.origin ?
        (u.pathname.startsWith('/static/') ? u.pathname.split('/').pop() : r.initiatorType) :
        'third-party:'+r.initiatorType,Math.round(r.startTime),Math.round(r.responseStart),
        Math.round(r.responseEnd),r.transferSize]})};
}"""


def public():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            for path in ('find-clients', 'outreach', 'direct'):
                ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
                ctx.add_init_script(PROBE)
                page = ctx.new_page()
                # No form fill, consent choice or click on any registration control.
                taps = []
                page.expose_function('noteTap', lambda t: taps.append(t))
                marketing = None
                if path != 'direct':
                    page.goto('https://evisor.app/'+path+'/', wait_until='domcontentloaded')
                    marketing = page.evaluate('('+TIMING+')()')['nav']
                    if path == 'outreach':
                        page.locator('[data-sample="1"]').tap()
                        page.locator('.answer .jump').tap()
                        page.wait_for_url('**/#example')
                    page.locator('#reveal').tap()
                    cta = page.locator('[data-cta=sample_local_preview]')
                    assert cta.get_attribute('href') == 'https://my.evisor.app/register'
                    cta.evaluate("a=>a.addEventListener('click',e=>noteTap(performance.timeOrigin+e.timeStamp),{once:true})")
                    cta.tap()
                    page.wait_for_url('https://my.evisor.app/register',wait_until='domcontentloaded')
                else:
                    page.goto('https://my.evisor.app/register', wait_until='domcontentloaded')
                page.locator('input[type=email]').wait_for(state='visible')
                # Do not rely on eval or relax the app's Content Security Policy.
                page.evaluate('''() => new Promise(resolve => {
                  const end = performance.now()+2000;
                  function check() {
                    if (window.journey?.ready || performance.now()>end) resolve();
                    else requestAnimationFrame(check);
                  }
                  check();
                })''')
                result = page.evaluate(TIMING)
                result.update(path=path, browser=browser.version, marketing=marketing, tap=taps[0] if taps else None)
                if result.get('ready') and taps:
                    result['tapToUsable'] = round(result['start'] - taps[0] + result['ready'])
                if path != 'direct':
                    page.go_back(wait_until='domcontentloaded')
                    page.wait_for_selector('#position')
                    result['back'] = page.evaluate("""()=>({
                      hash:location.hash, name:document.querySelector('#business').textContent,
                      position:document.querySelector('#position').textContent,
                      open:document.querySelector('#reveal').getAttribute('aria-expanded'),
                      fees:document.querySelector('#starter').textContent.includes('processing fees'),
                      selected:document.querySelector('[data-sample][aria-pressed=true]')?.dataset.sample,
                      visible:document.querySelector('#routes').getBoundingClientRect().bottom>0 &&
                        document.querySelector('#routes').getBoundingClientRect().top<innerHeight
                    })""")
                print('PUBLIC_JOURNEY', json.dumps(result),flush=True)
                ctx.close()
        finally:
            browser.close()


if __name__ == '__main__':
    public()
