"""Summarize lab measurements separately from public site visitor data."""
import json
import sys
from pathlib import Path

path = Path(sys.argv[1])
report = json.loads(path.read_text())
print(f'### Local Lighthouse test on {path.stem}\n')
for category in report['categories'].values():
    print(f"- {category['title']} {round(100 * category['score'])}/100")
audits = report['audits']
for key in ['first-contentful-paint', 'largest-contentful-paint', 'cumulative-layout-shift',
            'total-blocking-time', 'total-byte-weight']:
    metric = audits[key]
    print(f"- {metric['title']} {metric.get('displayValue', metric.get('numericValue'))}")
requests = audits['network-requests']['details']['items']
assert not any('.mp4' in x['url'] for x in requests), 'Video downloaded before playback'
assert not any('googletagmanager.com' in x['url'] for x in requests), 'Analytics started before consent'
print('- No initial video or GA script requests.\n')
