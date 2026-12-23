import test from 'node:test'
import assert from 'node:assert/strict'
import { capture } from '../public/voice.mjs'

test('browser waits through pauses and sends revised segments once on stop', () => {
  let engine
  globalThis.window = {
    SpeechRecognition: class {
      constructor() {
        engine = this
      }
      start() {
        this.onstart()
      }
      stop() {}
      abort() {
        this.onend()
      }
    },
  }
  const states = [],
    messages = []
  const rec = capture(
    false,
    (s) => states.push(s),
    (s) => messages.push(s),
    assert.fail,
  )
  assert.equal(engine.continuous, true)
  assert.equal(engine.interimResults, true)
  const hello = [{ transcript: ' Hello ' }]
  engine.onresult({ results: [hello] })
  engine.onresult({ results: [hello, [{ transcript: ' Mar ' }]] })
  assert.deepEqual(messages, [])
  rec.stop()
  engine.onresult({ results: [hello, [{ transcript: ' Margaret ' }]] })
  engine.onend()
  assert.deepEqual(states, ['starting', 'listening', 'processing', 'idle'])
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

test('unexpected browser disconnect keeps partial speech for review', () => {
  let engine
  globalThis.window = {
    SpeechRecognition: class {
      start() { engine = this }
      abort() {}
    },
  }
  const drafts = []
  capture(false, () => {}, assert.fail, assert.fail, text => drafts.push(text))
  engine.onresult({ results: [[{ transcript: 'Hello' }]] })
  engine.onend()
  engine.onend()
  assert.deepEqual(drafts, ['Hello'])
})
