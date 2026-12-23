const pauseMs = 2500

// Require sustained activity before arming the silence timer.
export function turnDetector() {
  let active = 0, lastVoice = null
  const recent = []
  return (level, now) => {
    // The lower end of a two-second window tracks steady background noise.
    recent.push(level)
    if (recent.length > 50) recent.shift()
    const floor = recent.length < 15 ? 0.003 : [...recent].sort((a, b) => a - b)[Math.floor(recent.length * 0.1)]
    const threshold = Math.max(0.005, floor * 2.2)
    if (level > threshold) {
      active++
      if (active >= 2) lastVoice = now
    } else {
      active = 0
    }
    return lastVoice !== null && !active && now - lastVoice >= pauseMs
  }
}

// Both paths capture exactly one turn. Cancel invalidates late callbacks.
export function capture(local, change, submit, report, draft) {
  let finished = false,
    stopping = false,
    transcript = '',
    recorder,
    recognizer,
    stream,
    context,
    poll,
    fallback,
    timer
  const controller = new AbortController()
  function stopMonitoring() {
    clearInterval(poll)
    clearTimeout(fallback)
    context?.close().catch(() => {})
    context = null
  }
  function release() {
    stopMonitoring()
    stream?.getTracks().forEach((t) => t.stop())
  }
  function monitor() {
    const source = context.createMediaStreamSource(stream)
    const analyser = context.createAnalyser()
    analyser.fftSize = 2048
    source.connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    const done = turnDetector()
    poll = setInterval(() => {
      analyser.getFloatTimeDomainData(samples)
      let energy = 0
      for (const sample of samples) energy += sample * sample
      if (done(Math.sqrt(energy / samples.length), performance.now())) stop()
    }, 40)
  }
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
    stopMonitoring()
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
      if (globalThis.window?.AudioContext && navigator.mediaDevices?.getUserMedia) {
        context = new AudioContext()
        await context.resume()
        if (finished) return
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        })
        if (finished) return release()
        monitor()
      }
      if (local) {
        if (!stream) stream = await navigator.mediaDevices.getUserMedia({ audio: true })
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
          if (!poll && !stopping && transcript) {
            clearTimeout(fallback)
            fallback = setTimeout(stop, pauseMs)
          }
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
