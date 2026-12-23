"""Render generated lines with the same British Emma settings as the static clips."""
import base64
import hashlib
from shutil import copyfileobj
from tempfile import NamedTemporaryFile
from urllib.request import urlopen
from io import BytesIO
from pathlib import Path
from threading import Lock
import wave

MODELS = Path(__file__).resolve().parent / 'models' / 'kokoro'


FILES = {
    'kokoro-v1.0.int8.onnx': '6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb',
    'voices-v1.0.bin': 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d',
}
RELEASE = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'


def prepare():
    MODELS.mkdir(parents=True, exist_ok=True)
    for name, expected in FILES.items():
        path = MODELS / name
        if path.exists():
            if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
                raise ValueError(f'Unexpected file at {path}. Move it aside and restart.')
            continue
        print(f'Downloading {name} for Margaret’s voice…', flush=True)
        with NamedTemporaryFile(dir=MODELS, delete=False) as tmp:
            temp = Path(tmp.name)
        try:
            with urlopen(RELEASE + name, timeout=120) as src, temp.open('wb') as dest:
                copyfileobj(src, dest)
            if hashlib.sha256(temp.read_bytes()).hexdigest() != expected:
                raise ValueError(f'Incomplete download for {name}')
            temp.replace(path)
        finally:
            temp.unlink(missing_ok=True)


class Emma:
    def __init__(self):
        from kokoro_onnx import Kokoro
        prepare()
        self.synth = Kokoro(str(MODELS / 'kokoro-v1.0.int8.onnx'),
                            str(MODELS / 'voices-v1.0.bin'))
        self.lock = Lock()

    def render(self, text):
        with self.lock:
            samples, rate = self.synth.create(
                text.replace('’', "'").replace('…', '...'),
                voice='bf_emma', speed=0.89, lang='en-gb')
        data = BytesIO()
        with wave.open(data, 'wb') as audio:
            audio.setnchannels(1)
            audio.setsampwidth(2)
            audio.setframerate(rate)
            audio.writeframes((samples.clip(-1, 1) * 32767).astype('<i2').tobytes())
        return base64.b64encode(data.getvalue()).decode('ascii')
