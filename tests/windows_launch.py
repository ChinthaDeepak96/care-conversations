"""Drive the actual batch launcher from the extracted submission on Windows."""
import base64
import io
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.request import Request, urlopen
import wave
import zipfile


def verify(root, url):
    def call(path, body=None):
        req = Request(url + path, data=body, headers={'Origin': url})
        with urlopen(req, timeout=120) as response:
            return json.load(response)

    assert call('/api/config') == {'local': True, 'ai': True}
    with urlopen(url, timeout=15) as response:
        assert b'Care Conversations' in response.read()
    print('Application loaded with AI and local voice enabled')
    words = call('/api/transcribe', (root / 'public/audio/hello.mp3').read_bytes())['text']
    print('Whisper:', words)
    assert 'morning' in words.lower()
    answer = call('/api/chat', json.dumps(['I would rather skip my shower.', words]).encode())
    assert answer['text'].strip()
    print('Llama:', answer['text'])
    with wave.open(io.BytesIO(base64.b64decode(answer['audio']))) as audio:
        assert audio.getnframes() > audio.getframerate() // 4
        assert any(audio.readframes(audio.getnframes()))
        print('Emma generated non-silent audio')


def main():
    dest = Path(os.environ['RUNNER_TEMP']) / 'HR review'
    with zipfile.ZipFile('Care-Conversations-HR.zip') as archive:
        assert archive.testzip() is None
        archive.extractall(dest)
    root = dest / 'Care-Conversations'
    assert not (root / 'models').exists()
    log = dest / 'startup.log'
    with log.open('wb') as output:
        proc = subprocess.Popen('cmd.exe /d /c call "Start Windows.cmd"',
                                cwd=root, stdout=output, stderr=subprocess.STDOUT,
                                stdin=subprocess.DEVNULL)
    try:
        end = time.monotonic() + 1800
        previous = ''
        while time.monotonic() < end:
            data = log.read_text(encoding='utf-8', errors='replace')
            if data and previous != data:
                print(data.splitlines()[-1][:250])
                previous = data
            if proc.poll() is not None:
                raise RuntimeError('Launcher exited before readiness')
            match = re.search(r'Open (http://localhost:[0-9]+)', data)
            if match:
                verify(root, match[1])
                return
            time.sleep(5)
        raise TimeoutError('Windows startup exceeded 30 minutes')
    except Exception:
        print(log.read_text(encoding='utf-8', errors='replace')[-3500:])
        raise
    finally:
        if proc.poll() is None:
            subprocess.run(['taskkill', '/F', '/T', '/PID', str(proc.pid)], check=False)


if __name__ == '__main__':
    main()
