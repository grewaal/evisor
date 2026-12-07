"""Render release assets from the canonical SVGs. Output public PNG bytes in chunks for the release commit."""
import base64, pathlib, os
from PIL import Image
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
assets=root/'assets/v4-release'
out=root/'brand-render'
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch()
    for name,source,w,h in [
        ('favicon-16.png','favicon.svg',16,16),
        ('favicon-32.png','favicon.svg',32,32),
        ('apple-touch-icon.png','favicon.svg',180,180),
        ('icon-192.png','favicon.svg',192,192),
        ('icon-512.png','favicon.svg',512,512),
        ('og.png','social-card.svg',1200,630)]:
        # Embedding the SVG at the target dimensions preserves its viewBox.
        svg=(assets/source).read_text()
        page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1)
        page.set_content('<style>html,body{margin:0;padding:0;background:transparent}svg{display:block;width:100vw;height:100vh}</style>'+svg)
        page.locator('svg').screenshot(path=str(out/name),omit_background=True,animations='disabled')
        page.close()
        raw=(out/name).read_bytes()
        assert raw[:8]==b'\x89PNG\r\n\x1a\n'
        assert int.from_bytes(raw[16:20],'big')==w and int.from_bytes(raw[20:24],'big')==h
        encoded=base64.b64encode(raw).decode()
        if os.environ.get('EMIT_BRAND_BYTES') == '1':
            for i in range(0,len(encoded),2000):
                print(f'BRANDPNG {name} {i//2000} {encoded[i:i+2000]}',flush=True)
            print(f'BRANDEND {name} {len(encoded)}',flush=True)
        print(f'BRAND ASSET PASS {name} {w}x{h}',flush=True)
    browser.close()
    Image.open(out/'icon-192.png').save(out/'favicon.ico',format='ICO',sizes=[(16,16),(32,32),(48,48)])
    raw=(out/'favicon.ico').read_bytes()
    assert raw[:4]==b'\x00\x00\x01\x00'
    if os.environ.get('EMIT_BRAND_BYTES') == '1':
        encoded=base64.b64encode(raw).decode()
        for i in range(0,len(encoded),2000):
            print(f'BRANDPNG favicon.ico {i//2000} {encoded[i:i+2000]}',flush=True)
        print(f'BRANDEND favicon.ico {len(encoded)}',flush=True)
