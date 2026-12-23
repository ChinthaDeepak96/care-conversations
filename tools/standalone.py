"""Export the browser-only version as one HTML file for a quick review."""
import base64
import json
from pathlib import Path
import re
import sys

public = Path(__file__).resolve().parents[1] / 'public'


def uri(path, mime):
    data = base64.b64encode(path.read_bytes()).decode()
    return f'data:{mime};base64,{data}'


html = (public / 'index.html').read_text()
css = (public / 'style.css').read_text()
for font in ['lora', 'sans']:
    css += '\n/*' + (public / f'assets/{font}-license.txt').read_text() + '*/\n'
    path = f'assets/{font}.ttf'
    css = css.replace(path, uri(public / path, 'font/ttf'))
audio = {p.stem: uri(p, 'audio/mpeg') for p in sorted((public / 'audio').glob('*.mp3'))}
script = 'const recordings = ' + json.dumps(audio) + '\n'
for module in ['icons', 'lines', 'session', 'voice', 'app']:
    code = (public / (module + '.mjs')).read_text()
    script += re.sub(r'^import .*$', '', code, flags=re.M) + '\n'
script = re.sub(r'const config = fetch.*?function begin', 'const config = Promise.resolve()\nfunction begin',
                script, flags=re.S)
script = script.replace("new Audio('audio/' + line.key + '.mp3')", 'new Audio(recordings[line.key])')
assert "new Audio(recordings" in script and 'const config = Promise.resolve()' in script
html = html.replace('<link rel="stylesheet" href="style.css" />', '<style>' + css + '</style>')
html = html.replace('<script type="module" src="app.mjs"></script>', '<script type="module">' + script + '</script>')
for path, mime in [('assets/margaret.webp', 'image/webp'), ('mark.svg', 'image/svg+xml')]:
    html = html.replace(path, uri(public / path, mime))
Path(sys.argv[1]).write_text(html)
