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
  if (mode === 'idle') $('prompt').textContent = 'Tap to speak'
}
function play(line) {
  silence()
  if (mode !== 'idle') return
  $('controls').classList.add('playing')
  $('prompt').textContent = 'Margaret is speaking…'
  const fallback = () => {
    if (!window.speechSynthesis) {
      silence()
      notice('Audio unavailable. Read the transcript above.')
      return
    }
    const voice = new SpeechSynthesisUtterance(line.text)
    playing = voice
    voice.lang = 'en-GB'
    voice.rate = 0.9
    voice.onend = () => {
      if (playing === voice) silence()
    }
    voice.onerror = () => {
      if (playing === voice) {
        silence()
        notice('Audio unavailable. Read the transcript above.')
      }
    }
    window.speechSynthesis.speak(voice)
  }
  if (!line.key) return fallback()
  const clip = new Audio('audio/' + line.key + '.mp3')
  playing = clip
  clip.onended = silence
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
  silence()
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
function send(value) {
  if (ended || !value.trim()) return
  begin()
  silence()
  notice('')
  const reply = session.respond(value.trim())
  if (reply.support) return finish(reply.key)
  append({ text: value.trim() }, true)
  append(reply)
  if (enabled) play(reply)
}
input.oninput = () => {
  $('send').disabled = !input.value.trim()
}
$('composer').onsubmit = (e) => {
  e.preventDefault()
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
  }[mode]
  $('prompt').textContent = prompt
  mic.setAttribute('aria-label', prompt)
  mic.innerHTML = icon(mode === 'listening' ? 'end' : 'mic')
  mic.disabled = mode === 'starting' || mode === 'processing'
  $('controls').classList.toggle('active', mode === 'listening')
  input.disabled = mode !== 'idle'
  $('send').disabled = mode !== 'idle' || !input.value.trim()
}
function startVoice() {
  begin()
  silence()
  notice('')
  listening = capture(local, setMode, send, notice, (text) => {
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
  clearInterval(interval)
  listening?.cancel()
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
    '<p>Use fictional details only. ' +
    (local
      ? 'Audio goes to the local server for transcription in memory.'
      : 'Your browser may send your speech to its recognition provider. You can type instead.') +
    '</p><p>Pause for 2.5 seconds to send, or tap again to send sooner. Each turn lasts up to 30 seconds. Your transcript stays in this tab and clears on reload. Device speech services may process replies that include a name.</p>'
  )
}
function info(title, html, record = false) {
  silence()
  listening?.cancel()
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
    '<h3>Start with Margaret</h3><p>Play her opening line using the speaker icon. Introduce yourself with a fictional name. Ask what worries her and listen before offering options.</p><h3>Speak or type</h3><p>Tap the microphone, allow access and speak. Short pauses are fine. Pause for 2.5 seconds to send automatically, or tap again to finish sooner. Each turn lasts up to 30 seconds. Margaret replies aloud when sound is on. Use the text box if words are missed.</p><h3>Respect her decision</h3><p>A shower is optional. End the session for feedback on your wording. If the exercise feels distressing, select Get support to stop and speak to your trainer.</p>',
  )
window.addEventListener('pagehide', () => {
  listening?.cancel()
  silence()
})
