"""Generate the no-JS offer and browser configuration. Default mode checks for drift."""
import json
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
assets = root / 'assets/v4-release'
source = json.loads((assets / 'launch-offer-source.json').read_text())
offer = json.loads((assets / 'launch-offer.json').read_text())
source['plans']['starter']['displayName'] = offer.pop('_liveDisplayOverride')['starter']
assert source == offer
plans = offer['plans']
config_file = assets / 'config.js'
prefix, raw = config_file.read_text().split(' = ', 1)
cfg = json.loads(raw.strip().rstrip(';'))
assert [p['key'] for p in cfg['plans']] == list(plans)
assert cfg['defaultBilling'] == 'monthly'
assert cfg['offerRevision'] == source['_revisions']['pricing']
for p in cfg['plans']:
    src = plans[p['key']]
    lim, find = src['limits'], src['findclients']
    p['name'] = src['displayName']
    p['price'] = {k: src[k] for k in ['monthly', 'annualMonthly', 'annualTotal']}
    p['contract'] = {k: lim[k] for k in ['clients', 'proposals', 'letters', 'templates']}
    p['contract'].update(documentSends=lim['monthlyDocumentSends'],
                         unlocks=find['unlocksPerMonthOrg'] or find['unlocksPerMonth'],
                         seats=src['seats'], territories=find['territories'])
    assert p['price']['annualTotal'] == p['price']['annualMonthly'] * 12
    if p['key'] != 'free':
        p['cta'] = 'Choose ' + p['name']

register = cfg['links']['register']
free, *paid = cfg['plans']
f = free['contract']
assert free['price']['monthly'] == f['unlocks'] == 0
html = f'''
      <article id="plan-free" tabindex="-1">
        <div class="free-identity"><h3 class="plan-name" id="free-plan-title">Free</h3><strong data-amt>$0</strong> <span>No time limit</span></div>
        <div class="free-details">
          <strong>{f['clients']} active clients · {f['documentSends']} document sends a month</strong>
          <p>Fee calculator, e-signatures and Evisor-branded documents.</p>
          <p class="free-access-note">See which contact methods are listed. Names and contact details stay hidden.</p>
        </div>
        <div class="free-action-quiet"><a class="btn" href="{register}" data-plan="free" data-cta="plan_free">Create free account</a><span>No card required</span></div>
      </article>
      <div class="line billing-row" style="justify-content:flex-end">
        <div class="billing switch enhanced" role="group" aria-label="Billing period">
          <button type="button" data-billing-opt="monthly" aria-pressed="true">Monthly</button>
          <button type="button" data-billing-opt="annual" aria-pressed="false">Annual</button>
        </div>
      </div>
      <div class="release-plans">'''
benefits = {
    'starter': ['Branding, proposal templates and payment links', 'View tracking and quote PDFs'],
    'practice': ['Everything in Essentials', 'Automated follow-ups, renewals and proposal-to-letter conversion'],
    'firm': ['Everything in Growth', 'Team roles, approvals and shared templates']
}
for p in paid:
    key, c, price = p['key'], p['contract'], p['price']
    shared = ' shared' if key == 'firm' else ''
    bullets = [f"<strong>{c['unlocks']}{shared} business unlocks</strong> a month",
               f"{c['clients'] or 'Unlimited'} active clients",
               f"{c['documentSends']}{shared} document sends a month",
               f"{c['seats']} seat" + ("s included" if c['seats'] > 1 else ""),
               *benefits[key]]
    lines = '\n'.join(f'            <li>{b}</li>' for b in bullets)
    html += f'''
        <article class="plan" id="plan-{key}">
          <h4 class="plan-name">{p['name']}</h4>
          <p>{p['tagline']}</p>
          <div><strong data-amt>${price['monthly']}</strong> / month</div>
          <p data-billed>Billed monthly</p>
          <noscript>${price['annualMonthly']}/month if billed annually at ${price['annualTotal']:,}.</noscript>
          <a class="btn" data-cta="plan_{key}" data-plan="{key}" href="{register}?plan={key}&amp;billing=monthly">{p['cta']}</a>
          <ul>
{lines}
          </ul>
        </article>'''
html += '''
      </div>
      <p class="small">Proposals and engagement letters share one monthly send limit. One unlock shows a business name and available contact details. On Firm, the whole team shares both monthly allowances.</p>
      <details class="plan-matrix">
        <summary>Compare all features and limits</summary>
        <div tabindex="0" role="region" aria-label="Plan comparison, scroll horizontally for more plans">
          <table><thead><tr><th scope="col">Feature</th>''' + ''.join(
    f'<th scope="col">{p["name"]}</th>' for p in cfg['plans']) + '</tr></thead><tbody>'

def row(name, values):
    global html
    cells = ''.join(f"<td>{v if v is not None else 'Unlimited'}</td>" for v in values)
    html += f'\n            <tr><th scope="row">{name}</th>{cells}</tr>'

def limits(key, shared=False):
    for plan in cfg['plans']:
        value = plan['contract'][key]
        yield f'{value} shared' if shared and plan['key'] == 'firm' else value

row('Active clients', limits('clients'))
row('Document sends / month', limits('documentSends', True))
row('Active proposals and letters', [f"{a} each" if a else None for a in limits('proposals')])
assert all(a == b for a,b in zip(limits('proposals'),limits('letters')))
row('Saved templates', limits('templates'))
row('Seats', limits('seats'))
row('Business unlocks / month', limits('unlocks', True))
row('Saved territories', limits('territories'))
row('Introduction PDFs / month', [p['findclients']['lettersPerMonth'] for p in plans.values()])
row('Business feed', ['Masked' if p['findclients']['feed']=='masked' else 'Details on unlock' for p in plans.values()])
features = {'pricing_v2':'Fee calculator', 'cosigners':'E-signatures and co-signers',
            'branding':'Custom branding', 'tracking':'View tracking', 'pricing_personalised':'Personalized pricing',
            'payment_links':'Payment links', 'proposal_templates':'Proposal templates', 'quotePdf':'Quote PDFs',
            'pipeline':'Prospect pipeline','csvExport':'Pipeline CSV export','premium_templates':'Premium templates',
            'chain':'Proposal to letter','followups':'Automatic follow-ups','renewals':'Renewals',
            'quickcharges':'Quick charges','analytics':'Analytics','firm_dashboard':'Firm dashboard',
            'approvals':'Approvals','roles':'Team roles','shared_templates':'Shared templates'}
for key, label in features.items():
    row(label, ['Yes' if (p['features'] | p['findclients'])[key] else 'No' for p in plans.values()])
html += '''
          </tbody></table>
        </div>
        <p>These are new account plans. Existing customers can check their terms in their account. Archiving a document frees active space without restoring a send.</p>
      </details>
      '''
index = root / 'index.html'
before = index.read_text().split('<!-- Catalog start -->')[0]
after = index.read_text().split('<!-- Catalog end -->')[1]
for path, expected in [(index, before+'<!-- Catalog start -->'+html+'<!-- Catalog end -->'+after),
                       (config_file, prefix+' = '+json.dumps(cfg, indent=2, ensure_ascii=False)+';\n')]:
    if '--write' in sys.argv:
        path.write_text(expected)
    assert path.read_text() == expected, f'{path.name} drift. Run python tests/render_plans.py --write'
print('PASS static HTML and configuration match offer')
