"""Only final, public material belongs in stories.json. Never store releases or drafts here."""
from html import escape
from pathlib import Path
import re
import json
import subprocess

START = '<!-- published stories -->'
END = '<!-- end stories -->'
MEDIA = '/assets/v4-release/stories/'


def clean(html):
    return re.sub(re.escape(START) + '.*?' + re.escape(END), '', html, flags=re.S)


def asset(root, name, extensions):
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]*\.(' + extensions + ')', name):
        raise ValueError('Use a versioned, anonymous local filename')
    source = root / MEDIA.lstrip('/') / name
    if not source.is_file() or source.is_symlink() or not source.stat().st_size:
        raise ValueError('Missing approved asset ' + name)
    return MEDIA + name


def check_movie(root, movie, captions, duration):
    path = root / movie.lstrip('/')
    with path.open('rb') as source:
        header = source.read(1024 * 1024)
    if b'moov' not in header or (b'mdat' in header and header.index(b'mdat') < header.index(b'moov')):
        raise ValueError('Use an MP4 with fast start')
    vtt = (root / captions.lstrip('/')).read_text(encoding='utf-8-sig')
    if not vtt.startswith('WEBVTT') or '-->' not in vtt:
        raise ValueError('Supply English WebVTT captions')
    info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-of', 'json',
        '-show_entries', 'format=duration:stream=codec_name', str(path)]))
    codecs = {s['codec_name'] for s in info['streams']}
    if not {'h264', 'aac'} <= codecs or abs(float(info['format']['duration'])-duration) > 1:
        raise ValueError('Check runtime, H.264 video and AAC audio')


def statement_html(story):
    # Only format existing text. Keep the complete statement visible on every device.
    words = story['statement']
    count = story.get('leadSentences', 1)
    if type(count) is not int or count not in (1, 2):
        raise ValueError('Lead with one or two sentences')
    sentences = re.split(r'(?<=[.!?]) ', words, maxsplit=count)
    lead, rest = ' '.join(sentences[:count]), ' '.join(sentences[count:])
    focus = story.get('emphasis')
    if focus is not None:
        if not focus.strip() or lead.count(focus) != 1:
            raise ValueError('Emphasize an exact phrase in the opening')
        before, match, after = lead.partition(focus)
        short = ' class="short-phrase"' if len(match.split()) <= 2 else ''
        opening = f'{escape(before)}<em{short}>{escape(match)}</em>{escape(after)}'
    else:
        opening = escape(lead)
    tail = ' ' + escape(rest) if rest else ''
    return f'<p class="story-statement"><span class="story-lead">{opening}</span>{tail}</p>'


def story_html(root, story):
    required = {'pages', 'context', 'credit', 'disclosure'}
    text_keys = story.keys() & {'quote', 'statement'}
    if len(text_keys) != 1:
        raise ValueError('Use one verbatim quote or one customer-approved statement')
    formatting = {'leadSentences', 'emphasis'} if 'statement' in story else set()
    allowed = required | text_keys | formatting | {'portrait', 'portraitSmall', 'body', 'clip'}
    if not required <= story.keys() or story.keys() - allowed:
        raise ValueError('Only approved public fields are allowed')
    if not all(story[k].strip() for k in ('context', *text_keys, 'credit')):
        raise ValueError('Story needs a context, excerpt and attribution')
    portrait = ''
    if story.get('portraitSmall') and not story.get('portrait'):
        raise ValueError('A small portrait needs the matching full-size portrait')
    if story.get('portrait'):
        photo = asset(root, story['portrait'], 'jpg|webp')
        variants = ''
        if story.get('portraitSmall'):
            small = asset(root, story['portraitSmall'], 'jpg|webp')
            variants = f' srcset="{small} 192w, {photo} 384w" sizes="(max-width: 740px) 64px, 88px"'
        portrait = f'<span class="story-portrait"><img loading="lazy" decoding="async" fetchpriority="low"{variants} src="{photo}" width="192" height="256" alt=""></span>'
    disclosure = escape(story['disclosure'])
    note = f'\n          <p class="story-note">{disclosure}</p>' if disclosure else ''
    # Reserve quotation marks for a customer's own words.
    if 'statement' in story:
        passage = statement_html(story)
    else:
        passage = f'<blockquote>“{escape(story["quote"])}”</blockquote>'
    more = ''
    if story.get('body'):
        more = '<details><summary>Read the full story</summary><p>'+escape(story['body'])+'</p></details>'
    if story.get('clip'):
        clip = story['clip']
        if set(clip) != {'video','poster','captions','title','seconds','transcript','verified'}:
            raise ValueError('Incomplete clip or unexpected fields')
        if clip['verified'] is not True or not clip['transcript'].strip() or not clip['title'].strip():
            raise ValueError('Omit the clip until approved and playback verified')
        movie = asset(root, clip['video'], 'mp4')
        image = asset(root, clip['poster'], 'jpg|webp')
        vtt = asset(root, clip['captions'], 'vtt')
        seconds = clip['seconds']
        if not isinstance(seconds, int) or seconds < 1:
            raise ValueError('Provide a measured runtime')
        check_movie(root, movie, vtt, seconds)
        title = escape(clip['title'])
        more += f'''<div class="story-film">
          <button type="button" class="enhanced" data-film="{movie}" data-captions="{vtt}">
            <img loading="lazy" src="{image}" alt=""><span>Watch {title} · {seconds//60}:{seconds%60:02d}</span>
          </button>
          <p role="status"></p>
          <details><summary>Read transcript</summary><p>{escape(clip['transcript'])}</p></details>
        </div>'''
    return f'''<article class="story">
      <div class="story-feature">
        <div class="byline">
          {portrait}
          <strong>{escape(story['credit'])}</strong>
        </div>
        <div class="story-copy">
          <h3>{escape(story['context'])}</h3>
          {passage}{note}
        </div>
      </div>
{more}
    </article>'''


def publish(html, slug, stories, root):
    if not stories:
        return html
    groups = {}
    for story in stories:
        section = story['pages'].get(slug)
        if section:
            groups.setdefault(section, []).append(story_html(root, story))
    if not groups:
        return html
    for section, articles in groups.items():
        if section not in {'hero','guide','find','sign','quote','pricing'}:
            raise ValueError('Unknown story placement')
        slot = html.index('</section>', html.index(f'data-section="{section}"')) + len('</section>')
        if html[slot:].lstrip().startswith('<aside id="cookie-consent"'):
            slot = html.index('</aside>', slot) + len('</aside>')
        label = 'stories' if len(groups) == 1 else 'stories-' + section
        controls = ''
        if len(articles)>1:
            controls = f'''<div class="story-nav enhanced">
              <button type="button" aria-label="Previous story">←</button>
              <span role="status" aria-atomic="true">1 of {len(articles)}</span>
              <button type="button" aria-label="Next story">→</button></div>'''
            articles = ['<div class="story-stack">' + ''.join(articles) + '</div>']
        block = f'''
  <section class="wrap" data-stories data-section="stories" aria-labelledby="{label}">
          <h2 id="{label}">How bookkeepers use Evisor</h2>{controls}
          {''.join(articles)}
          <p class="account-credit">Customer experiences summarized by Evisor with permission. Portraits are illustrative.</p>
        </section>'''
        html = html[:slot]+START+block+END+html[slot:]
    if len(groups) == 1 and len(next(iter(groups.values()))) > 1:
        link = START + '<a href="#stories">Stories</a>\n      ' + END
        html = html.replace('<a href="#pricing">Pricing</a>', link + '<a href="#pricing">Pricing</a>', 1)
    assets = '<link rel="stylesheet" href="/assets/v4-release/stories.css?v=4">\n'
    if any(len(items) > 1 for items in groups.values()) or 'data-film=' in html:
        assets += '<script src="/assets/v4-release/stories.js?v=3" defer></script>\n'
    return html.replace('</head>', START+assets+END+'</head>')
