"""Generate the static Pages entry points. No runtime templates or redirects."""
import argparse
from html import escape
import json
from pathlib import Path
import re
from string import Template
from render_stories import clean, publish

ROOT = Path(__file__).resolve().parents[1]
CAMPAIGNS = json.loads((ROOT / 'tests/campaigns.json').read_text())
DOMAIN = 'https://evisor.app/'
GENERATED = '<!-- Generated from index.html and tests/campaigns.json by tests/render_campaigns.py -->'


def sub(source, pattern, value):
    updated, count = re.subn(pattern, lambda _: value, source)
    if count != 1:
        raise ValueError(f'Expected one {pattern}, found {count}')
    return updated


GUIDES = json.loads((ROOT / 'tests/guides.json').read_text())


def render_guide(html, slug, config):
    # Give the two writing guides their email editor next to the question.
    editor = ''
    if slug in ('outreach', 'first-client'):
        start = html.index('            <details class="email-example')
        end = html.index('</details>', start) + len('</details>')
        editor = html[start:end]
        html = html[:start] + html[end:]
    referral = slug == 'more-clients'
    first = GUIDES[0]
    buttons = ' '.join(
        f'<button type="button" data-sample="{i}" aria-pressed="{str(i==0).lower()}">{escape(label)}</button>'
        for i, label in zip((0, 1, 4), config['choices'], strict=True))
    copy = '' if referral else (
        '<button class="outline enhanced" id="copy-question" type="button">Copy question</button>'
        '<span id="copy-status" role="status"></span>')
    fields = {k: escape(config[k]) for k in ('intro','heading','label','next','prompt')}
    question = '<p id="question">' + escape(first['search' if referral else 'question']) + '</p>'
    reason = {'first-client': 'cue', 'more-clients': 'referral'}.get(slug, 'why')
    why = '<p id="why">' + escape(first[reason]) + '</p>'
    answer = why + question if slug == 'first-client' else question + why
    if slug == 'outreach':
        answer = '<p id="opening">' + escape(first['lead']) + '</p>' + answer
    if slug in ('first-client', 'more-clients'):
        fields['next'] = ('<strong id="try-trade">Try plumbing near your ZIP code.</strong> '
                          'In Find Clients, preview contact options free. Names and available details require a paid unlock.')
    compare = ''
    if slug == 'outreach':
        compare = ('        <details class="compare-opening"><summary>Would that work for a different business?</summary>'
                   '<strong id="other-trade">' + escape(GUIDES[1]['category']) + '</strong>'
                   '<p id="other-question">' + escape(GUIDES[1]['question']) + '</p>'
                   '<p>If the two questions are interchangeable, try naming a task the business actually does.</p></details>')
    content = Template((ROOT/'tests/guide.html').read_text()).substitute(
        **fields, buttons=buttons, copy=copy, compare=editor + compare, answer=answer,
        context='Search example' if referral else escape(first['category']))
    start = html.index('      <div class="hero-copy">')
    end = html.index('      <div class="sample"', start)
    return (html[:start] + content + html[end:]).replace('data-section="hero"', 'data-section="guide"', 1)


def render(html, slug, config):
    home = slug == 'home'
    canonical = DOMAIN if home else DOMAIN + slug + '/'
    version = config.get('cardVersion', 'v4')
    image = f'{DOMAIN}assets/v4-release/share/{slug}-{version}.jpg'
    title, description = config['title'], config['description']
    html = sub(html, r'<title>.*?</title>', f'<title>{escape(title)}</title>')
    html = sub(html, r'<link rel="canonical" .*?>', f'<link rel="canonical" href="{canonical}">')
    metadata = {
        'description': description,
        'robots': 'index,follow,max-image-preview:large' if home else 'noindex,follow',
        'og:url': canonical,
        'og:image:type': 'image/jpeg',
    }
    for prefix in ('og', 'twitter'):
        for field, value in [('title', title), ('description', description),
                             ('image', image), ('image:alt', config['alt'])]:
            metadata[f'{prefix}:{field}'] = value
    for key, value in metadata.items():
        attribute = 'property' if key.startswith('og:') else 'name'
        tag = f'<meta {attribute}="{key}" content="'
        html = sub(html, tag + '.*?">', tag + escape(value) + '">')
    data = json.dumps(GUIDES, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    html = sub(html, '<script id="guide-data".*?</script>',
               f'<script id="guide-data" type="application/json">{data}</script>')
    if home:
        return html

    html = html.replace('<html lang="en">', GENERATED + '\n<html lang="en">')
    html = html.replace('<body>', f'<body data-intent="{slug}">')
    if 'close' in config:
        title, copy, action = (escape(t) for t in config['close'])
        html = sub(html, '<h2 id="final-title">.*?</p>', f'<h2 id="final-title">{title}</h2><p>{copy}</p>')
        html = html.replace('data-cta="final">Start free', f'data-cta="final">{action}')
    if config.get('section') == 'guide':
        return render_guide(html, slug, config)
    if slug == 'find-clients':
        html = sub(html, '<h1 .*?</h1>', '<h1 id="hero-title" data-hero-h1>' + escape(config['hero']) + '</h1>')
        html = sub(html, '<p class="intro">.*?</p>', '<p class="intro">' + escape(config['intro']) + '</p>')
        return html.replace('For US bookkeepers', 'Find Clients for US bookkeepers', 1)

    # Start on the actual tool. Move the complete section to keep all IDs and CTAs.
    section = config['section']
    start = html.rindex('  <section ', 0, html.index(f'data-section="{section}"'))
    end = html.index('  </section>\n', start) + len('  </section>\n')
    tool = html[start:end]
    html = html[:start] + html[end:]
    html = html.replace('<h1 id="hero-title"', '<h2 id="hero-title"').replace('</h1>', '</h2>')
    tool = sub(tool, f'<h2 id="{section}-title">.*?</h2>',
               f'<h1 id="{section}-title">{escape(config["heading"])}</h1>')
    if slug == 'coverage':
        tool = sub(tool, '(?s)<!-- market-intro -->.*?<!-- /market-intro -->',
                   '<p>A national search can still be thin in your town. Try one industry near your ZIP code on Free before deciding whether to pay for details.</p>')
    if slug == 'engagement-letters':
        tool = sub(tool, '<p>You quoted for .*?</p>', '<p>Your client sends the bank statements on the 12th. Are reports still due on the 15th? This example makes the deadline depend on receiving records by the 5th.</p>')
        tool = sub(tool, '<p>Try changing the scope.*?</p>', '<p>Try a signature. Clients can sign by link without an Evisor account.</p>')
        tool = tool.replace('Preview engagement letter</button>', 'Try a sample signature</button>')
        tool = tool.replace('class="scope-choice enhanced"', 'class="scope-choice enhanced" hidden')
        tool = tool.replace('aria-pressed="true" data-document="proposal"', 'aria-pressed="false" data-document="proposal"')
        tool = tool.replace('aria-pressed="false" data-document="letter"', 'aria-pressed="true" data-document="letter"')
        tool = sub(tool, '<h3 id="document-title">.*?</h3>', '<h3 id="document-title">Engagement letter</h3>')
        tool = sub(tool, '<p id="document-intro">.*?</p>',
                   '<p id="document-intro">We’ll provide the following services each month for the fee below.</p>')
        tool = tool.replace('id="letter-note" hidden', 'id="letter-note"')
    if section == 'sign':
        label = 'Sample engagement letter' if slug == 'engagement-letters' else 'Sample bookkeeping proposal'
        tool = tool.replace('Proposals &amp; engagement letters', label)
    if section == 'pricing':
        tool = tool.replace('<h1 id="pricing-title">', '<p class="label">Evisor pricing</p><h1 id="pricing-title">')
    # The entry section now owns the page heading. Promote its subheadings too.
    tool = re.sub(r'<h([34])(.*?)>(.*?)</h\1>',
                  lambda m: f'<h{int(m[1])-1}{m[2]}>{m[3]}</h{int(m[1])-1}>', tool)
    # Keep the next step beside the resource, before general product information.
    primary = tool
    if section == 'quote':
        example = re.search(r'(?s)  <section [^>]+id="sign" .*?</section>\n', html).group()
        html = html.replace(example, '')
        primary += example
    return html.replace('  <section class="hero"', primary + '  <section class="hero"')


def focus(html, slug):
    """Keep secondary tools one tap away without losing bookmarks or no-JS access."""
    if slug == 'home':
        return html

    def fold(page, start, end, key, summary):
        a = page.index(start)
        b = page.index(end, a) + len(end)
        return (page[:a] + f'  <details class="extra-tools" id="more-{key}">\n'
                + f'    <summary class="wrap">{escape(summary)}</summary>\n'
                + page[a:b] + '  </details>\n' + page[b:])

    if slug in ('fee-calculator', 'proposals', 'engagement-letters', 'pricing'):
        consent = re.search(r'(?s)  <aside id="cookie-consent".*?</aside>', html).group()
        html = html.replace(consent, '').replace('  <section class="hero"', consent+'\n  <section class="hero"')
        # Include the tour and coverage card. The primary tool and story stay visible.
        a = html.index('  <section id="find"')
        end = html.index('  </section>', a) + len('  </section>')
        html = html[:end] + '<!-- end discovery -->' + html[end:]
        html = fold(html, '  <section class="hero"', '<!-- end discovery -->', 'discovery',
                    'Explore Find Clients and watch the walkthrough')
    if slug != 'fee-calculator':
        html = fold(html, '  <section class="section ink" id="quote"', '  </section>', 'quote',
                    'Calculate a monthly bookkeeping fee')
    if slug not in ('proposals', 'engagement-letters', 'fee-calculator'):
        html = fold(html, '  <section class="section" id="sign"', '  </section>', 'sign',
                    'Try a proposal and engagement letter')
    if slug != 'pricing':
        html = fold(html, '  <section id="pricing"', '  </section>', 'plans',
                    'Compare Free and paid plans from $39/month')
    return fold(html, '  <section class="section" id="straight"', '  </section>', 'practice',
                'Explore onboarding, renewals and fee reviews')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    source = clean((ROOT / 'index.html').read_text())
    stories = json.loads((ROOT/'tests/stories.json').read_text())
    for story in stories:
        if not story['pages'] or set(story['pages']) - CAMPAIGNS.keys():
            raise ValueError('List the exact approved pages')

    for key, cfg in CAMPAIGNS.items():
        path = (ROOT if key == 'home' else ROOT / key) / 'index.html'
        content = focus(publish(render(source, key, cfg), key, stories, ROOT), key)
        if args.write:
            path.parent.mkdir(exist_ok=True)
            path.write_text(content)
        elif not path.exists() or path.read_text() != content:
            raise SystemExit(f'Stale {path}. Run python3 tests/render_campaigns.py --write')
        assert content.count('<h1 ') == 1
        version = cfg.get('cardVersion', 'v4')
        assert (ROOT / f'assets/v4-release/share/{key}-{version}.jpg').is_file()
    print(f'PASS {len(CAMPAIGNS)} static entries')
