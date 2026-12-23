import test from 'node:test'
import assert from 'node:assert/strict'
import { capture } from '../public/voice.mjs'

test('browser recognition submits one final turn despite a second result', () => {
  let engine
  globalThis.window = {
    SpeechRecognition: class {
      constructor() {
        engine = this
      }
      start() {
        this.onstart()
      }
      abort() {
        this.onend()
      }
    },
  }
  const states = [],
    messages = []
  capture(
    false,
    (s) => states.push(s),
    (s) => messages.push(s),
    assert.fail,
  )
  const result = { results: [[{ transcript: '  Hello Margaret  ' }]] }
  engine.onresult(result)
  engine.onresult(result)
  assert.deepEqual(states, ['starting', 'listening', 'idle'])
  assert.deepEqual(messages, ['Hello Margaret'])
})

test('no late recognition after support or session end', () => {
  let engine
  globalThis.window = {
    SpeechRecognition: class {
      constructor() {
        engine = this
      }
      start() {
        this.onstart()
      }
      abort() {}
    },
  }
  const rec = capture(false, () => {}, assert.fail, assert.fail)
  rec.cancel()
  engine.onresult({ results: [[{ transcript: 'Can we talk?' }]] })
  engine.onend()
})

test('a microphone granted after cancellation is released immediately', async () => {
  let resolveAccess
  const audio = new Promise((resolve) => {
    resolveAccess = resolve
  })
  let stopped = false
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: { getUserMedia: () => audio },
    },
  })
  const rec = capture(true, () => {}, assert.fail, assert.fail)
  rec.cancel()
  resolveAccess({
    getTracks: () => [
      {
        stop() {
          stopped = true
        },
      },
    ],
  })
  await audio
  assert.ok(stopped)
})
