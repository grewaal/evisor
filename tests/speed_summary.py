"""Summarize lab measurements separately from public site visitor data."""
import json
import sys
from statistics import median
from pathlib import Path

if len(sys.argv) > 2:
    runs = [json.loads(Path(path).read_text()) for path in sys.argv[1:]]
    scores = [round(100 * run['categories']['performance']['score']) for run in runs]
    lcp = [run['audits']['largest-contentful-paint']['numericValue'] for run in runs]
    print(f"### Median of {len(runs)} mobile runs")
    print(f"- Performance {median(scores)}/100 (range {min(scores)}–{max(scores)})")
    print(f"- Largest Contentful Paint {median(lcp) / 1000:.2f} s")
    sys.exit(0)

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
