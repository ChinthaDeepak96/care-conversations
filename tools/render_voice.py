"""Optional build step. Run from the project root with Node and kokoro-onnx."""
import json
from pathlib import Path
import subprocess
import sys

from kokoro_onnx import Kokoro

model = Path(sys.argv[1])
synth = Kokoro(str(model / 'kokoro-v1.0.int8.onnx'), str(model / 'voices-v1.0.bin'))
source = "import {lines} from './public/lines.mjs'; console.log(JSON.stringify(lines))"
lines = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', source]))
for key, text in lines.items():
    trainer = key in ('support', 'urgent')
    audio, rate = synth.create(text.replace('’', "'").replace('…', '...'),
                               voice='af_heart' if trainer else 'bf_emma',
                               speed=0.94 if trainer else 0.89,
                               lang='en-us' if trainer else 'en-gb')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate),
                    '-ac', '1', '-i', '-', '-b:a', '80k', f'public/audio/{key}.mp3'],
                   input=audio.tobytes(), check=True)
