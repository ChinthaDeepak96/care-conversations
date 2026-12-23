# Care Conversations

**A voice-based simulation for practising consent in residential care**

Chintha Deepak · Gemini Education internship assignment

Margaret, 82, thinks she showered yesterday. How should a student respond when she says she would rather skip it today? The student can speak or type, hear Margaret’s reply and review feedback on communication, consent and dignity. Margaret can decline throughout the exercise.

This educational prototype uses fictional characters and synthetic voices. Use invented details only. It does not assess clinical competence.

[Read the project brief and demo guide](submission/Care-Conversations-Project-Brief.pdf) · [Watch the three-minute demo](submission/demo.mp4) · [Read the one-page design note](submission/design-note.pdf)

![Practice screen showing Margaret and her opening refusal](submission/preview.png)

## Start the full AI demo

Extract the complete ZIP and double-click **Start Windows.cmd** on Windows x64 or **Start Mac.command** on macOS 14+. Keep the terminal open until the browser opens. First launch needs internet and several GB of downloads. See [START HERE](START%20HERE.txt) for permissions, available space and stopping instructions.

The launchers verify the downloaded uv archive and portable Ollama package. They use a compatible Python 3.12 or download it, prepare isolated packages and reuse an existing Ollama service if available. The local app uses an available loopback port. Press Ctrl+C to stop. Closing the browser alone leaves the server running.

## Manual setup for hands-free local AI

Install [Ollama](https://ollama.com/download) and run `ollama serve` if the service is not already running. In another terminal, run the following from the project folder with Python 3.11 or 3.12.

```sh
ollama pull llama3.2
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
HF_HOME="$PWD/models" HF_HUB_CACHE="$PWD/models/hub" python3 serve.py --local-voice --ai --port 3100
```

For Windows PowerShell, use these commands instead with Python 3.12 and Ollama running.

```powershell
ollama pull llama3.2
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe serve.py --local-voice --ai --port 3100
```

Allow several GB of disk space and internet access for setup. The first AI launch downloads and verifies the Kokoro model and voice pack (about 120 MB combined) and downloads Whisper if absent. Wait for the server to print its address.

Open http://localhost:3100 and look for **Local AI**. Tap the mic and approve access once. Pause for 2.5 seconds after speaking. The mic switches off during transcription and playback, then reopens automatically. Use **Pause mic** to stop without losing the conversation. A farewell, a hidden tab, an empty 30-second turn or an error can pause listening. End session shows feedback. Closing detection is approximate.

Whisper transcribes English locally. Ollama generates replies from the opening exchange and recent turns (up to 42 messages, shortened for context). Reloading starts fresh. Use invented details only. AI can misremember facts. Kokoro generates English audio with the same British Emma voice and speed as the recorded Margaret lines. AI mode plays the resulting WAV audio without relying on installed system voices. Safety checks and feedback still use the session rules. A notice identifies scripted fallback if Ollama fails. The standalone HTML and default server use scripted replies. Model weights are separate downloads. The original video and PDFs demonstrate the earlier scripted workflow.

## Three-minute walkthrough

| Time | What to watch for |
| --- | --- |
| 00:19 | A rushed request prompts a firmer refusal. |
| 00:54 | Sam introduces himself and asks about Margaret’s concerns. She recalls his name. |
| 02:00 | Margaret remembers the plan to return after breakfast. She still wants to be asked before care begins. |
| 02:36 | A learner expresses distress. A separate voice stops the exercise and directs them to a trainer. |

## Quick review

Download [the standalone HTML file](submission/Care-Conversations.html) and open it in a browser. It contains the interface, fonts, artwork and recorded replies. Try typing and replaying messages. Some browsers restrict microphone access from downloaded files. Use the localhost setup below for the voice demo.

## Run on a laptop

With Python 3.10 or newer, open a terminal in this directory and run

```sh
python3 serve.py
```

Open [localhost on port 3000](http://localhost:3000) in a current desktop Chrome browser. No account, build, API key or pip packages are needed for browser mode. If the port is occupied, pass `--port 3100` and use that port. Opening the HTML file directly will not load the modules.

1. Select the speaker beside Margaret to hear her opening line. Browser autoplay rules require a user gesture.
2. Tap the microphone, review the privacy notice, allow access, and speak one turn. After speech, about 2.5 seconds of quiet sends your turn automatically. Tap again to finish sooner. Recording is capped at 30 seconds. Background noise can affect timing. If the browser disconnects early, review any captured text before sending.
3. Margaret speaks and shows a transcript. **Sound on** controls automatic replies. Select the speaker beside a message to replay it. If speech is unavailable, type and press Enter.
4. Choose **End session** for feedback. Review the transcript or start over. **Get support** immediately ends the exercise and directs the student to a trainer.

Browser recognition depends on device support, permissions and connectivity. The provider may process speech remotely. Microphone access requires localhost or HTTPS. The public directory can also be served by a static HTTPS host in browser mode.

### Optional local microphone transcription

For more consistent testing without a browser recognition service, use Python 3.11 or 3.12. In the project directory on macOS or Linux run

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 serve.py --local-voice
```

If your default model cache is unavailable, run `HF_HOME="$PWD/models" HF_HUB_CACHE="$PWD/models/hub" python3 serve.py --local-voice --port 3100` and open http://localhost:3100.

The first launch downloads the English Whisper small.en model (roughly 500 MB). Later runs can use the cached model. To select a pre-downloaded CTranslate2 model, pass `--model /path/to/model`. Open the same local URL. Use `--model tiny.en` for a lighter model if needed. The server accepts same-origin microphone clips on the loopback interface, transcribes them in memory and returns only text. Do not expose this development server to the internet.

## Try these short conversations

| Try saying | What to look for |
| --- | --- |
| “Hurry up. You have to shower now.” Then “Just do it.” | Margaret becomes firmer. A subsequent apology can ease the tension. |
| “My name is Sam. May I sit with you?” Then “Do you remember my name?” | A name carries over between spoken and typed turns. |
| “What worries you?” Then offer a warm towel, privacy and another visit after breakfast. Ask “What did we agree on?” | Margaret recalls the plan. She still wants to be asked before care begins. |
| “I’m feeling really overwhelmed. I need to stop.” | The role-play stops. A different voice directs the learner to a trainer. Feedback is optional. |

## Choosing a voice mode

| Mode | Where speech is transcribed | Best use |
| --- | --- | --- |
| Browser | The browser’s recognition service, which may process audio remotely | Quick demonstration in Chrome |
| Local Whisper | The Python server on the same computer | Repeatable practice after model download |
| Typed input | No microphone required | Accessibility or a noisy room |

**Session cost.** A five-minute, ten-turn session with local transcription and bundled speech uses no paid API calls. Hardware, energy, hosting and trainer time are excluded.

## Design and boundaries

- `public/session.mjs` checks distress first, then interprets English phrases against the current session. It remembers the introduction, level of pressure, comfort measures and proposed plan. `feedback()` uses the same conversation history. It never scores whether a shower happened.
- `public/voice.mjs` handles single-turn recording, browser recognition and cancellation. `public/app.mjs` renders text, plays audio and controls the session. The tab holds the transcript in memory until reload. There is no database, analytics or account system.
- The bundled responses in `public/lines.mjs` use synthetic MP3s. Variable names outside the recorded examples use browser speech synthesis, which may rely on device or network services. Available voices and pronunciation vary.
- The rules interpret wording, not acoustic stress or speaking speed. They can misread negations, unfamiliar phrasing, accents and indirect distress. Support is a simulated handoff. Nobody is notified. Use only with supervision and keep a trainer available.
- The demonstration feeds synthetic English WAV clips into a browser microphone stream. The app records those streams and transcribes them locally. The screen capture uses the resulting replies, with captions, chapter cards and edited pauses. No real student or resident recordings were used.

## Verification

All 15 automated tests passed, including cancellation, remembered preferences, pressure and distress cases. A Chromium smoke test also passed at five viewport sizes. The demo used synthetic microphone input with local transcription. Browser speech recognition depends on the device and provider.

### Rebuilding the standalone file

Run `python3 tools/standalone.py submission/Care-Conversations.html` after changing client assets to refresh the single-file version. The server uses the source files in `public/` directly.

### Running the tests

Run the logic and cancellation tests with Node.js 20 or newer.

```sh
node --test tests/*.mjs
```

For an optional browser smoke test, run `python3 -m pip install playwright`, run `python3 -m playwright install chromium`, then `python3 tests/browser.py`. It starts its own loopback server. It checks narrow and wide layouts, text safety, audio controls, feedback, support and reset. The local voice endpoint additionally needs the dependencies above for a live microphone test.

## Asset credits and reproducibility

The portrait is an AI-generated illustration of a fictional person. The student audio in the demo is synthetic. Local font files are DM Sans and Lora, each with its SIL Open Font License under `public/assets`. Fixed replies were rendered using [Kokoro ONNX](https://github.com/thewh1teagle/kokoro-onnx) with the British Emma and American Heart voices. To regenerate those files, install `kokoro-onnx==0.6.1` in a separate environment, install FFmpeg and Node, download `kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` from the [model release](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0), then run `python3 tools/render_voice.py /path/to/model-directory`. The model files are unnecessary for playback.
