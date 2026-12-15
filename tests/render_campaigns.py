"""Generate the static Pages entry points. No runtime templates or redirects."""
import argparse
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
CAMPAIGNS = json.loads((ROOT / 'tests/campaigns.json').read_text())
DOMAIN = 'https://evisor.app/'
GENERATED = '<!-- Generated from index.html and tests/campaigns.json by tests/render_campaigns.py -->'


def sub(source, pattern, value):
    updated, count = re.subn(pattern, lambda _: value, source)
    if count != 1:
        raise ValueError(f'Expected one {pattern}, found {count}')
    return updated


def render(html, slug, config):
    home = slug == 'home'
    canonical = DOMAIN if home else DOMAIN + slug + '/'
    image = f'{DOMAIN}assets/v4-release/share/{slug}-v3.jpg'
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
    if home:
        return html

    html = html.replace('<html lang="en">', GENERATED + '\n<html lang="en">')
    html = html.replace('<body>', f'<body data-intent="{slug}">')
    if 'hero' in config:
        if slug in ('outreach', 'first-client', 'find-clients'):
            html = html.replace('href="#coverage"><svg', 'href="#example"><svg', 1)
            html = html.replace('<span>Check state coverage</span>', '<span>Try a sample profile</span>', 1)
        html = sub(html, '<h1 .*?</h1>', '<h1 id="hero-title" data-hero-h1>' + escape(config['hero']) + '</h1>')
        return sub(html, '<p class="intro">.*?</p>', '<p class="intro">' + escape(config['intro']) + '</p>')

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
        tool = sub(tool, '<p>You sit down.*?</p>\n.*?<p>Start with work.*?</p>',
                   '<p>Check state coverage here. Then use your free account to see which trades and ZIP codes match your practice.</p>')
    if slug == 'engagement-letters':
        tool = sub(tool, '<h3 id="document-title">.*?</h3>', '<h3 id="document-title">Engagement letter</h3>')
        tool = sub(tool, '<p id="document-intro">.*?</p>',
                   '<p id="document-intro">We’ll provide the following services each month for the fee below.</p>')
        tool = tool.replace('id="letter-note" hidden', 'id="letter-note"')
    if section == 'sign':
        # Make the fee editor lead back to the existing example even above it.
        tool = tool.replace('Proposals &amp; engagement letters', 'Bookkeeping proposals &amp; engagement letters')
    # The entry section now owns the page heading. Promote its subheadings too.
    tool = re.sub(r'<h([34])(.*?)>(.*?)</h\1>',
                  lambda m: f'<h{int(m[1])-1}{m[2]}>{m[3]}</h{int(m[1])-1}>', tool)
    return html.replace('  <section class="hero"', tool + '  <section class="hero"')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    source = (ROOT / 'index.html').read_text()
    for key, cfg in CAMPAIGNS.items():
        path = (ROOT if key == 'home' else ROOT / key) / 'index.html'
        content = render(source, key, cfg)
        if args.write:
            path.parent.mkdir(exist_ok=True)
            path.write_text(content)
        elif not path.exists() or path.read_text() != content:
            raise SystemExit(f'Stale {path}. Run python3 tests/render_campaigns.py --write')
        assert content.count('<h1 ') == 1
        assert (ROOT / f'assets/v4-release/share/{key}-v3.jpg').is_file()
    print(f'PASS {len(CAMPAIGNS)} static entries')
