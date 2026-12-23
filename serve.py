"""Run locally with Python 3.10+. Only --local-voice needs dependencies."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from threading import Lock

import margaret

ROOT = Path(__file__).resolve().parent / 'public'
model = None
ai_model = None
emma = None
busy = Lock()


class Handler(SimpleHTTPRequestHandler):
    def respond(self, data, status=200):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == '/api/config':
            return self.respond({'local': model is not None, 'ai': bool(ai_model)})
        return super().do_GET()

    def do_POST(self):
        chat = self.path == '/api/chat' and ai_model
        if not chat and (self.path != '/api/transcribe' or model is None):
            return self.respond({}, 404)
        if self.headers.get('Origin') not in {f'http://{host}:{self.server.server_port}'
                                              for host in ('localhost', '127.0.0.1')}:
            return self.respond({}, 403)
        length = self.headers.get('Content-Length', '')
        if not length.isdecimal() or not 0 < int(length) <= 4_000_000:
            return self.respond({}, 413)
        if chat:
            if int(length) > 100_000:
                return self.respond({}, 413)
            try:
                messages = margaret.conversation(json.loads(self.rfile.read(int(length))))
            except ValueError:
                return self.respond({}, 400)
            try:
                answer = margaret.reply(ai_model, messages)
            except (OSError, RuntimeError, ValueError, KeyError, TypeError):
                return self.respond({}, 503)
            try:
                answer['audio'] = emma.render(answer['text'])
            except Exception:
                # Preserve the transcript if voice synthesis fails.
                answer['audio'] = None
            return self.respond(answer)
        try:
            audio = BytesIO(self.rfile.read(int(length)))
            with busy:
                segments, _ = model.transcribe(audio, language='en', beam_size=5,
                                               condition_on_previous_text=False,
                                               vad_filter=True, vad_parameters=dict(min_silence_duration_ms=2500))
                text = ' '.join(s.text.strip() for s in segments)
            self.respond({'text': text})
        except Exception:
            self.respond({}, 422)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--local-voice', action='store_true')
    parser.add_argument('--model', default='small.en', help='Whisper model ID or local directory')
    parser.add_argument('--port', type=int, default=3000)
    parser.add_argument('--ai', action='store_true', help='Generate replies with local Ollama')
    parser.add_argument('--open', action='store_true', help='Open the app in the default browser')
    args = parser.parse_args()
    if args.ai:
        from emma import Emma
        emma = Emma()
        ai_model = 'llama3.2'
    if args.local_voice:
        from faster_whisper import WhisperModel
        model = WhisperModel(args.model, device='cpu', compute_type='int8', cpu_threads=2)
    with ThreadingHTTPServer(('127.0.0.1', args.port), partial(Handler, directory=str(ROOT))) as server:
        print(f'Open http://localhost:{server.server_port}', flush=True)
        if args.open:
            import webbrowser
            webbrowser.open(f'http://localhost:{server.server_port}')
        server.serve_forever()
