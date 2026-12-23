import { icon } from './icons.mjs'
import { lines } from './lines.mjs'
import { Session } from './session.mjs'
import { capture } from './voice.mjs'

const $ = (id) => document.getElementById(id)
const chat = $('chat'),
  mic = $('mic'),
  input = $('input'),
  outcome = $('outcome')
const session = new Session()
const historyText = [lines.opening]
let ai = false, pending, handsFree = false, wakeTimer

function pauseVoice() {
  handsFree = false
  clearTimeout(wakeTimer)
  $('pauseVoice').hidden = true
  if (!playing && mode === 'idle') $('prompt').textContent = 'Tap to speak'
  listening?.cancel()
}
$('pauseVoice').onclick = () => {
  pauseVoice()
  notice('Microphone paused. Tap to resume.')
}
function wake() {
  clearTimeout(wakeTimer)
  if (!handsFree) return
  wakeTimer = setTimeout(() => {
    if (handsFree && !ended && !document.hidden && !playing && mode === 'idle') startVoice()
  }, 400)
}
let local = false,
  enabled = true,
  playing,
  listening,
  mode = 'idle',
  ended = false
let started,
  interval,
  permissionExplained = false
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)))
document.querySelectorAll('.wave').forEach((w) => {
  w.innerHTML = [
    3, 6, 11, 6, 16, 26, 14, 9, 21, 33, 17, 11, 26, 40, 21, 12, 23, 12, 6,
  ]
    .map(
      (h, i) =>
        '<b style="--size:' + h + 'px;--delay:-' + (i % 5) * 0.13 + 's"></b>',
    )
    .join('')
})
const config = fetch('./api/config')
  .then((r) => (r.ok ? r.json() : {}))
  .then((c) => {
    local = c.local === true
    ai = c.ai === true
    if (ai) $('conversationMode').textContent = 'Local AI'
  })
  .catch(() => {})
function begin() {
  if (started || ended) return
  started = Date.now()
  interval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - started) / 1000)
    $('timer').textContent = [Math.floor(elapsed / 60), elapsed % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
  }, 500)
}
function notice(value) {
  $('notice').textContent = value
}
function silence() {
  if (playing) {
    playing.onended = playing.onerror = null
    if (playing.pause) playing.pause()
    else window.speechSynthesis?.cancel()
    playing = null
  }
  $('controls').classList.remove('playing')
  if (mode === 'idle') $('prompt').textContent = handsFree ? 'Listening again shortly…' : 'Tap to speak'
}
function playbackDone() {
  silence()
  wake()
}
function play(line) {
  silence()
  if (mode !== 'idle') return
  $('controls').classList.add('playing')
  $('prompt').textContent = 'Margaret is speaking…'
  const fallback = () => {
    if (ai || !window.speechSynthesis) {
      silence()
      pauseVoice()
      notice('Audio unavailable. Read the transcript above.')
      return
    }
    const voice = new SpeechSynthesisUtterance(line.text)
    playing = voice
    voice.lang = 'en-GB'
    const localVoice = window.speechSynthesis.getVoices().find(
      (v) => v.localService && v.lang === 'en-GB' && /Serena|Kate|Stephanie|Fiona|Grandma/i.test(v.name),
    )
    if (localVoice) voice.voice = localVoice
    voice.rate = 0.9
    voice.onend = () => {
      if (playing === voice) playbackDone()
    }
    voice.onerror = () => {
      if (playing === voice) {
        silence()
        pauseVoice()
        notice('Audio unavailable. Read the transcript above.')
      }
    }
    window.speechSynthesis.speak(voice)
  }
  if (!line.key && !line.audio) return fallback()
  const clip = line.audio ? new Audio('data:audio/wav;base64,' + line.audio) : new Audio('audio/' + line.key + '.mp3')
  playing = clip
  clip.onended = playbackDone
  clip.onerror = () => { if (playing === clip) fallback() }
  clip.play().catch(() => {
    if (playing === clip) fallback()
  })
}
function toggle() {
  $('sound').innerHTML =
    icon(enabled ? 'volume' : 'mute') + 'Sound ' + (enabled ? 'on' : 'off')
  $('sound').setAttribute('aria-pressed', enabled)
}
toggle()
$('sound').onclick = () => {
  enabled = !enabled
  playbackDone()
  toggle()
}
function append(line, mine = false) {
  const row = document.createElement('div')
  row.className = 'turn' + (mine ? ' me' : '')
  row.innerHTML =
    (mine ? '' : '<img src="assets/margaret.webp" alt="">') +
    '<div><div class="speaker"></div><div class="bubble"></div></div>'
  const label = row.querySelector('.speaker')
  label.textContent = mine ? 'You' : 'Margaret'
  if (!mine) {
    const button = document.createElement('button')
    button.className = 'replay'
    button.innerHTML = icon('volume')
    button.setAttribute('aria-label', 'Play Margaret’s response')
    button.onclick = () => {
      begin()
      play(line)
    }
    label.append(button)
  }
  row.querySelector('.bubble').textContent = line.text
  chat.append(row)
  chat.scrollTop = chat.scrollHeight
}
append({ key: 'opening', text: lines.opening })
async function send(value) {
  const text = value.trim()
  if (ended || mode !== 'idle' || !text) return
  begin()
  silence()
  notice('')
  // Support takes priority. The local rules also supply feedback and offline replies.
  let reply = session.respond(text)
  if (reply.support) return finish(reply.key)
  append({ text }, true)
  setMode('thinking')
  await config
  if (ended) return
  let closing = reply.key === 'goodbye'
  if (ai) {
    historyText.push(text)
    if (historyText.length > 42) historyText.splice(3, 2)
    pending = new AbortController()
    const timeout = setTimeout(() => pending.abort(), 40000)
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(historyText),
        signal: pending.signal,
      })
      if (!response.ok) throw Error()
      const answer = await response.json()
      if (!answer.text?.trim()) throw Error()
      reply = { text: answer.text, audio: answer.audio }
      closing = answer.closing === true
    } catch {
      if (!ended) notice('Local AI unavailable. Using a scripted reply.')
    } finally {
      clearTimeout(timeout)
      pending = null
    }
    if (ended) return
    historyText.push(reply.text)
  }
  setMode('idle')
  append(reply)
  if (closing && handsFree) {
    pauseVoice()
    notice('Conversation finished. Tap to continue or choose End session for feedback.')
  }
  if (enabled) play(reply)
  else playbackDone()
}
input.oninput = () => {
  $('send').disabled = !input.value.trim()
}
$('composer').onsubmit = (e) => {
  e.preventDefault()
  pauseVoice()
  const value = input.value
  input.value = ''
  input.oninput()
  send(value)
}
function setMode(next) {
  mode = next
  const prompt = {
    idle: 'Tap to speak',
    starting: 'Opening microphone…',
    listening: 'Listening… Pause to send',
    processing: 'Transcribing…',
    thinking: 'Margaret is thinking…',
  }[mode]
  $('prompt').textContent = prompt
  mic.setAttribute('aria-label', prompt)
  mic.innerHTML = icon(mode === 'listening' ? 'end' : 'mic')
  mic.disabled = mode !== 'idle' && mode !== 'listening'
  $('controls').classList.toggle('active', mode === 'listening')
  input.disabled = mode !== 'idle'
  $('send').disabled = mode !== 'idle' || !input.value.trim()
}
function startVoice() {
  if (ended || document.hidden || mode !== 'idle') return
  clearTimeout(wakeTimer)
  handsFree = true
  $('pauseVoice').hidden = false
  begin()
  silence()
  notice('')
  listening = capture(local, setMode, send, (message) => {
    pauseVoice()
    notice(message)
  }, (text) => {
    pauseVoice()
    input.value = [input.value, text].filter(Boolean).join(' ')
    input.oninput()
    notice('Listening ended early. Check the text below before sending.')
  })
}
mic.onclick = async () => {
  if (mode === 'listening') return listening.stop()
  await config
  if (ended || mode !== 'idle') return
  if (!permissionExplained) return info('Voice privacy', privacyText(), true)
  startVoice()
}
function finish(key) {
  if (ended) return outcome.showModal()
  ended = true
  pending?.abort()
  setMode('idle')
  clearInterval(interval)
  pauseVoice()
  silence()
  $('state').textContent = key ? 'Stopped' : 'Complete'
  $('dot').style.background = '#b55f3e'
  $('end').textContent = 'View feedback'
  $('controls').hidden = true
  $('resultLabel').textContent = key ? 'Student support' : 'Session complete'
  $('resultTitle').textContent = key ? 'Let’s pause here' : 'Your feedback'
  $('summary').textContent = key
    ? lines[key] + ' This app does not notify anyone.'
    : session.turns.length
      ? 'Margaret’s decision is hers. Here’s what to practise.'
      : 'No responses yet. Try these prompts in your next session.'
  for (const [title, message] of session.feedback()) {
    const h = document.createElement('h3'),
      p = document.createElement('p')
    h.textContent = title
    p.textContent = message
    $('feedback').append(h, p)
  }
  if (key) {
    $('review').textContent = 'View feedback'
    $('feedback').hidden = true
    $('again').textContent = 'New session'
    if (enabled) play({ key, text: lines[key] })
  }
  outcome.showModal()
}
$('end').onclick = () => finish()
$('help').onclick = () => finish('support')
$('again').onclick = () => location.reload()
$('review').onclick = () => {
  if ($('feedback').hidden) {
    $('feedback').hidden = false
    $('review').textContent = 'Review transcript'
  } else outcome.close()
}
outcome.onclose = silence
function privacyText() {
  return (
    (ai ? '<p>Recent messages go to Ollama on this computer. AI replies may be inaccurate. Reload to clear the conversation.</p>' : '') +
    '<p>Use fictional details only. ' +
    (local
      ? 'Audio goes to the local server for transcription in memory.'
      : 'Your browser may send your speech to its recognition provider. You can type instead.') +
    '</p><p>The mic automatically reopens after each reply until goodbye, inactivity, or Pause mic. Pause for 2.5 seconds to send, or tap again to send sooner. Each turn lasts up to 30 seconds. Your transcript stays in this tab and clears on reload. ' +
    (ai ? 'Kokoro generates Margaret’s voice on this computer.</p>' : 'Device speech services may process spoken replies.</p>')
  )
}
function info(title, html, record = false) {
  silence()
  pauseVoice()
  $('infoTitle').textContent = title
  $('copy').innerHTML = html
  const ok = $('info').querySelector('.primary')
  ok.textContent = record ? 'Start microphone' : 'Got it'
  ok.onclick = () => {
    $('info').close()
    if (record) {
      permissionExplained = true
      startVoice()
    }
  }
  $('info').showModal()
}
$('info').querySelector('.close').onclick = () => $('info').close()
$('privacy').onclick = async () => {
  await config
  info('Voice privacy', privacyText())
}
$('guide').onclick = () =>
  info(
    'Practice guide',
    '<h3>Start with Margaret</h3><p>Play her opening line using the speaker icon. Introduce yourself with a fictional name. Ask what worries her and listen before offering options.</p><h3>Speak or type</h3><p>Tap the microphone, allow access and speak. After each reply the mic listens again. Choose Pause mic to stop. Short pauses are fine. Pause for 2.5 seconds to send automatically, or tap again to finish sooner. Each turn lasts up to 30 seconds. Margaret replies aloud when sound is on. Use the text box if words are missed.</p><h3>Respect her decision</h3><p>A shower is optional. End the session for feedback on your wording. If the exercise feels distressing, select Get support to stop and speak to your trainer.</p>',
  )
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseVoice()
})
window.addEventListener('pagehide', () => {
  pending?.abort()
  pauseVoice()
  silence()
})
