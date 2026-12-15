"""Read-only comparison against the public application. No signup, billing or checkout."""
import json, pathlib, re
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
catalog=json.loads((root/'assets/v4-release/launch-offer.json').read_text())['plans']
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':1440,'height':900})
    # The only actions are loading a public page and changing its display toggle.
    response=page.goto('https://my.evisor.app/choose-plan?billing=annual',wait_until='domcontentloaded',timeout=30000)
    assert response and response.ok, f'Public app HTTP status: {response.status if response else "none"}'
    page.get_by_test_id('plan-card-starter').wait_for(timeout=30000)
    for period in ['annual','monthly']:
        page.get_by_test_id('billing-'+period).click()
        for key in ['starter','practice','firm','free']:
            card=page.get_by_test_id('plan-card-'+key)
            print('LIVE_CARD '+json.dumps({'period':period,'key':key,'text':card.inner_text(),'name':card.locator('h2,h3').first.inner_text(),'price':page.get_by_test_id('price-'+key).inner_text() if key!='free' else '$0'},ensure_ascii=False),flush=True)
        print('LIVE_MATRIX '+json.dumps({'period':period,'rows':page.get_by_test_id('plan-comparison').locator('tr').evaluate_all('rows=>rows.map(r=>Array.from(r.cells).map(c=>c.innerText))')},ensure_ascii=False),flush=True)
    print('LIVE_TITLE '+page.title(),flush=True)
    for period in ['annual','monthly']:
        page.get_by_test_id('billing-'+period).click()
        for key in ['starter','practice','firm']:
            plan=catalog[key]
            card=page.get_by_test_id('plan-card-'+key)
            expect(card.locator('h3')).to_have_text(plan['displayName'])
            expect(page.get_by_test_id('price-'+key)).to_have_text('$'+format(plan['annualMonthly' if period=='annual' else 'monthly'],','))
            content=card.inner_text()
            assert str(plan['limits']['monthlyDocumentSends'])+' proposal and engagement-letter sends a month' in content, (key,content)
            unlocks=plan['findclients']['unlocksPerMonthOrg'] or plan['findclients']['unlocksPerMonth']
            assert str(unlocks)+' unlocks a month' in content,(key,content)
            if period=='annual':
                assert '$'+format(plan['annualTotal'],',') in content,(key,content)
            print(f'LIVE DISPLAY PASS {key} {period}',flush=True)
    expect(page.get_by_test_id('plan-card-free').locator('h2')).to_contain_text('Free')
    assert '3 proposal and engagement-letter sends a month' in page.get_by_test_id('plan-card-free').inner_text()
    print('LIVE NEW-CUSTOMER DISPLAY PARITY PASS; no checkout or payment attempted',flush=True)
    browser.close()

# GET the registration summary for each destination. Never fill a field or submit a form.
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    for key, name in [('free','Free'),('starter','Essentials'),('practice','Growth'),('firm','Firm')]:
        for billing in (['monthly','annual'] if key != 'free' else ['monthly']):
            query = f'?plan={key}&billing={billing}' if key != 'free' else ''
            url = 'https://my.evisor.app/register'+query
            response = page.goto(url, wait_until='domcontentloaded')
            assert response and response.ok
            expect(page.locator('input[type=email]').first).to_be_visible(timeout=20000)
            expect(page.locator('body')).to_contain_text(
                'Start on Free. No credit card required.' if not query else 'continue with '+name)
            if query:
                interval='annually' if billing=='annual' else 'monthly'
                expect(page.locator('body')).to_contain_text(f'{name}, billed {interval}')
            assert page.url==url
            print('PASS live signup',name,billing)
    browser.close()
