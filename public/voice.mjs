// Both paths capture exactly one turn. Cancel invalidates late callbacks.
export function capture(local, change, submit, report, draft) {
  let finished = false,
    stopping = false,
    transcript = '',
    recorder,
    recognizer,
    stream,
    timer
  const controller = new AbortController()
  const release = () => stream?.getTracks().forEach((t) => t.stop())
  const finish = (message, error) => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    release()
    controller.abort()
    recognizer?.abort()
    change('idle')
    if (message) submit(message)
    else if (error) report(error)
  }
  const noSpeech = 'No words detected. Try again or type below.'
  const failure =
    'Voice input unavailable. Check microphone access or type below.'
  function stop() {
    if (finished || stopping) return
    stopping = true
    clearTimeout(timer)
    change('processing')
    if (recorder?.state === 'recording') recorder.stop()
    else if (recognizer) {
      timer = setTimeout(() => finish(transcript, noSpeech), 3000)
      recognizer.stop()
    }
  }
  async function start() {
    change('starting')
    try {
      if (local) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (finished) return release()
        const chunks = []
        recorder = new MediaRecorder(stream)
        recorder.ondataavailable = (e) => chunks.push(e.data)
        recorder.onerror = () => finish('', failure)
        recorder.onstop = async () => {
          release()
          if (finished) return
          try {
            const response = await fetch('/api/transcribe', {
              method: 'POST',
              body: new Blob(chunks, { type: recorder.mimeType }),
              signal: controller.signal,
            })
            if (!response.ok) throw Error()
            finish((await response.json()).text, noSpeech)
          } catch {
            finish('', 'Transcription failed. Please try again or type below.')
          }
        }
        recorder.start()
        change('listening')
      } else {
        const Recognizer =
          window.SpeechRecognition || window.webkitSpeechRecognition
        if (!Recognizer)
          return finish(
            '',
            'Use Chrome or the local voice server, or type below.',
          )
        recognizer = new Recognizer()
        recognizer.lang = 'en-US'
        recognizer.continuous = true
        recognizer.interimResults = true
        recognizer.onstart = () => {
          if (!finished && !stopping) change('listening')
        }
        recognizer.onresult = (event) => {
          if (finished) return
          // Results include earlier segments and revisions to the interim tail.
          transcript = Array.from(event.results, (result) =>
            result[0].transcript.trim(),
          ).filter(Boolean).join(' ')
        }
        function ended(error) {
          if (finished) return
          if (stopping && !error) return finish(transcript, noSpeech)
          if (transcript && draft) {
            finish()
            draft(transcript)
          } else finish('', error || noSpeech)
        }
        recognizer.onend = () => ended()
        recognizer.onerror = (e) =>
          ended(e.error === 'no-speech' ? noSpeech : failure)
        recognizer.start()
      }
      timer = setTimeout(stop, 30000)
    } catch {
      finish('', failure)
    }
  }
  start()
  return { stop, cancel: () => finish() }
}
