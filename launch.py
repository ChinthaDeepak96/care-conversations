"""Prepare the local runtime, opening the browser only after the app is ready."""
import hashlib
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tarfile
import time
from urllib.request import Request, urlopen
import zipfile

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / 'models'
WIN = sys.platform == 'win32'
API = 'http://127.0.0.1:11434/api/'
VERSION = '0.12.11'


def portable():
    name, digest = (
        ('ollama-windows-amd64.zip', 'eaae7d713d221caca1b958e11972bcaca9a06b06faa830e8de168d8de831ffa7')
        if WIN else
        ('ollama-darwin.tgz', 'f5ba3b7f3d262262ff971e7bc731bdf69c750796e0ac8b1b3a7eb97a4b0ae281')
    )
    folder = CACHE / (name + '-' + VERSION)
    folder.mkdir(parents=True, exist_ok=True)
    exe = folder / ('ollama.exe' if WIN else 'ollama')
    done = folder / '.ready'
    if exe.exists() and done.exists():
        return exe
    archive = CACHE / name
    print('Preparing portable Ollama...')
    if not archive.exists():
        subprocess.run(['curl.exe' if WIN else 'curl', '-fL', '--retry', '3',
                        f'https://github.com/ollama/ollama/releases/download/v{VERSION}/{name}',
                        '-o', str(archive)], check=True)
    with archive.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != digest:
            archive.unlink()
            raise RuntimeError('Incomplete Ollama download. Reopen the launcher to retry.')
    if WIN:
        with zipfile.ZipFile(archive) as z:
            z.extractall(folder)
    else:
        with tarfile.open(archive) as z:
            z.extractall(folder, filter='data')
    if not exe.is_file():
        raise RuntimeError('Missing Ollama binary')
    done.touch()
    archive.unlink()
    return exe


def models():
    try:
        with urlopen(API + 'tags', timeout=3) as response:
            return [item['name'] for item in json.load(response)['models']]
    except OSError:
        return None


def ensure_llama():
    if any(name in ('llama3.2', 'llama3.2:latest') for name in models() or []):
        return
    print('Downloading Llama 3.2. This can take several minutes.')
    request = Request(API + 'pull', data=b'{"model":"llama3.2"}',
                      headers={'Content-Type': 'application/json'})
    progress = None
    with urlopen(request, timeout=600) as response:
        for line in response:
            event = json.loads(line)
            if 'error' in event:
                raise RuntimeError(event['error'])
            state = event['status']
            if event.get('total'):
                state += ' ' + str(100 * event.get('completed', 0) // event['total']) + '%'
            if state != progress:
                print(state)
                progress = state
    if progress != 'success':
        raise RuntimeError('Model download interrupted. Reopen to resume.')


def prepare_whisper():
    from faster_whisper.utils import download_model
    from huggingface_hub import constants

    try:
        cached = Path(download_model('small.en', local_files_only=True))
        if all((cached / name).is_file() for name in
               ('model.bin', 'config.json', 'tokenizer.json', 'vocabulary.txt')):
            return str(cached)
    except OSError:
        pass
    for attempt in range(3):
        try:
            print(f'Downloading Whisper small.en (attempt {attempt + 1}/3)')
            return download_model('small.en')
        except Exception as error:
            if attempt == 2:
                raise RuntimeError('Whisper download failed. Reopen to retry.') from None
            print(f'Download interrupted ({type(error).__name__}). Retrying…')
            constants.HF_HUB_DISABLE_XET = not constants.HF_HUB_DISABLE_XET
            time.sleep(5 * (attempt + 1))


def main():
    os.chdir(ROOT)
    CACHE.mkdir(exist_ok=True)
    os.environ.update(HF_HOME=str(CACHE), HF_HUB_CACHE=str(CACHE / 'hub'),
                      HF_HUB_DOWNLOAD_TIMEOUT='300')
    child = None
    try:
        if models() is None:
            env = dict(os.environ, OLLAMA_HOST='127.0.0.1:11434',
                       OLLAMA_MODELS=str(CACHE / 'llama'), OLLAMA_NO_CLOUD='1')
            child = subprocess.Popen([str(portable()), 'serve'], env=env)
            for _ in range(90):
                if models() is not None:
                    break
                if child.poll() is not None:
                    raise RuntimeError('Ollama could not start. Check the message above.')
                time.sleep(1)
            else:
                raise RuntimeError('Ollama startup timed out.')
        ensure_llama()
        print('Preparing Emma and Whisper. Your browser will open automatically.')
        sys.argv = ['serve.py', '--ai', '--local-voice', '--model', prepare_whisper(), '--port', '0', '--open']
        runpy.run_path(str(ROOT / 'serve.py'), run_name='__main__')
    finally:
        if child and child.poll() is None:
            child.terminate()
            child.wait(timeout=15)


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        print('Stopped.')
