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
free = cfg['plans'][0]
assert free['key'] == 'free'
assert free['price']['monthly'] == free['contract']['unlocks'] == 0
assert free['contract']['documentSends'] == 3
assert plans['free']['findclients']['feed'] == 'masked'
assert all(plans[key]['findclients']['feed'] == 'full' for key in ('starter', 'practice', 'firm'))

html = """
      <div class="billing switch enhanced" role="group" aria-label="Billing period">
        <button type="button" data-billing-opt="monthly" aria-pressed="true">Monthly</button>
        <button type="button" data-billing-opt="annual" aria-pressed="false">Annual</button>
      </div>
      <div class="plans">"""
taglines = {
    'free': 'Explore your area or quote a referral.',
    'starter': 'Reach out and send branded proposals.',
    'practice': 'Manage follow-ups and renewals.',
    'firm': 'Work together on one client list.',
}
benefits = {
    'free': ['Fee calculator and e-signatures'],
    'starter': ['Track prospects', 'Your branding and payment links'],
    'practice': ['Automatic follow-ups and renewals', 'Turn proposals into letters'],
    'firm': [f"{plans['firm']['seats']} seats included", 'Shared templates and approvals'],
}
for p in cfg['plans']:
    key, c, price = p['key'], p['contract'], p['price']
    badge = '<span class="pick">For solo outreach</span>' if key == 'starter' else ''
    button = 'btn primary' if key == 'starter' else 'btn'
    if key == 'free':
        href = f'{register}?next=%2Ffind-clients'
        billing = 'No card required. No time limit.'
        bullets = ['See which contact methods are listed', 'Names and contact details stay hidden']
    else:
        href = f'{register}?plan={key}&amp;billing=monthly'
        billing = f"Or ${price['annualMonthly']}/mo billed annually at ${price['annualTotal']:,}."
        bullets = [f"Details for {c['unlocks']} businesses a month"]
    clients = 'Unlimited' if c['clients'] is None else c['clients']
    bullets.extend([f'{clients} active clients', f"Send {c['documentSends']} documents a month", *benefits[key]])
    lines = '\n'.join(f'            <li>{b}</li>' for b in bullets)
    html += f"""
        <article class="plan" id="plan-{key}">
          {badge}<h3>{p['name']}</h3>
          <p>{taglines[key]}</p>
          <div class="price"><strong data-amt>${price['monthly']}</strong> /month</div>
          <p data-billed>{billing}</p>
          <a class="{button}" data-cta="plan_{key}" data-plan="{key}" href="{href}">{p['cta']}</a>
          <ul>
{lines}
          </ul>
        </article>"""
html += '''
      </div>
      <p class="plan-note">Each business you choose on a paid plan reveals its name and available contact details. Sending a proposal and an engagement letter counts as two documents. On Firm, the team shares both monthly limits.</p>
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
row('Documents sent per month', limits('documentSends', True))
row('Active proposals and letters', [f"{a} each" if a else None for a in limits('proposals')])
assert all(a == b for a,b in zip(limits('proposals'),limits('letters')))
row('Saved templates', limits('templates'))
row('Seats', limits('seats'))
row('Businesses you can reveal per month', limits('unlocks', True))
row('Saved territories', limits('territories'))
row('Introduction PDFs per month', [p['findclients']['lettersPerMonth'] for p in plans.values()])
row('Business names and contact details', ['Hidden' if p['findclients']['feed'] == 'masked' else 'Available when selected' for p in plans.values()])
features = {'pricing_v2':'Fee calculator', 'cosigners':'E-signatures and co-signers',
            'branding':'Custom branding', 'tracking':'See when a client opens a document', 'pricing_personalised':'Personalized pricing',
            'payment_links':'Payment links', 'proposal_templates':'Proposal templates', 'quotePdf':'Quote PDFs',
            'pipeline':'Track prospects','csvExport':'Export prospects to CSV','premium_templates':'Premium templates',
            'chain':'Turn a proposal into a letter','followups':'Automatic follow-ups','renewals':'Renewals',
            'quickcharges':'Quick charges','analytics':'Analytics','firm_dashboard':'Firm dashboard',
            'approvals':'Approvals','roles':'Team roles','shared_templates':'Shared templates'}
for key, label in features.items():
    row(label, ['Yes' if (p['features'] | p['findclients'])[key] else 'No' for p in plans.values()])
html += '''
          </tbody></table>
        </div>
        <p>These plans apply to new accounts. Existing customers can check their plan in Evisor. Archiving a document frees a slot but does not change how many documents you sent this month.</p>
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
