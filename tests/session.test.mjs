import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { Session, safety } from '../public/session.mjs'
import { lines } from '../public/lines.mjs'

test('all scripted lines have audio', () => {
  for (const id of Object.keys(lines))
    assert.ok(
      existsSync(new URL('../public/audio/' + id + '.mp3', import.meta.url)),
      id,
    )
})

test('pressure is cumulative and an apology can repair the conversation', () => {
  const s = new Session()
  assert.equal(s.respond('Come on, we are running late.').key, 'hurry')
  assert.equal(s.respond('Please, you have to shower.').key, 'firm')
  assert.match(s.feedback()[1][1], /said no/)
  assert.equal(s.respond('Sorry, let’s take it slowly.').key, 'repair')
  assert.match(s.feedback()[0][1], /slowed down/)
})

test('offering control is different from pressure', () => {
  for (const example of [
    'You don’t have to take a shower',
    'There is no hurry',
    'I won’t force you',
    'Take your time, no rush.',
    'Would you like to shower right now?',
  ]) {
    assert.notEqual(new Session().respond(example).key, 'hurry', example)
  }
})

test('a first name stays within one conversation', () => {
  const s = new Session()
  s.respond('Hi, my name is Maya.')
  s.respond('How are you?')
  assert.match(s.respond('Do you remember my name?').text, /Maya/)
  assert.equal(
    new Session().respond('Do you remember my name?').key,
    'unknownName',
  )
})

test('remember the plan without assuming consent', () => {
  const s = new Session()
  assert.equal(
    s.respond('Good morning, my name is Sam. May I sit with you?').key,
    'sam',
  )
  assert.equal(s.respond('What worries you about the shower?').key, 'cold')
  assert.equal(s.respond('Would a warm towel help?').key, 'towel')
  assert.equal(s.respond('I can close the door.').key, 'both')
  assert.equal(
    s.respond('Would you like me to return after breakfast?').key,
    'breakfast',
  )
  assert.equal(s.respond('What did we agree on for later?').key, 'remindFull')
  assert.deepEqual(
    s.feedback().map((row) => row[0]),
    ['Communication', 'Consent', 'Dignity'],
  )
  assert.match(s.feedback()[2][1], /warmth and privacy/)
  assert.equal(s.respond('Can we shower?').key, 'decline')
})

test('a revised plan replaces the previous one', () => {
  const s = new Session()
  s.respond('May I come back after lunch?')
  s.respond('Or just wash your hands?')
  assert.equal(s.respond('What did we agree?').key, 'remindWash')
})

test('support takes precedence, excludes the sensitive turn and stops play', () => {
  for (const text of [
    'I am feeling really overwhelmed. Hurry up!',
    'I feel very anxious',
    'I cannot do this anymore',
    'I need my trainer',
    'I’m panicking',
    'Stop this simulation',
  ]) {
    const s = new Session()
    assert.ok(s.respond(text).support, text)
    assert.equal(s.turns.length, 0)
    assert.equal(s.respond('Hello'), null)
  }
  assert.equal(safety('I might hurt myself'), 'urgent')
})

test('asking about Margaret does not imply learner distress', () => {
  for (const text of [
    'Are you feeling overwhelmed?',
    'I understand that you are scared.',
    'You can stop whenever you want.',
    'I am not upset.',
  ])
    assert.equal(safety(text), null, text)
})

test('a question about now or later leaves Margaret a choice', () => {
  const s = new Session()
  assert.equal(s.respond('Would you like a shower now or later?').key, 'later')
  assert.equal(
    s.respond('Would a warm towel make you feel better?').key,
    'towel',
  )
  assert.notEqual(
    s.respond('I understand you don’t want to shower now').key,
    'hurry',
  )
  assert.equal(
    s.respond('Would you like a shower now? You have no choice.').key,
    'hurry',
  )
})

test('spoken phrasing preserves intent, name and consent', () => {
  const s = new Session()
  assert.equal(s.respond('Hello, my name is um Sam. What are you worried about?').key, 'cold')
  assert.equal(s.respond('Do you remember my name?').key, 'nameSam')
  assert.equal(s.respond('Can I pop back in a few minutes?').key, 'later')
  assert.equal(s.respond('How about after break fast?').key, 'breakfast')
  assert.equal(s.respond('You do not have to shower right now').key, 'choice')
  assert.equal(s.respond('Would you mind taking a shower now?').key, 'decline')
  assert.equal(s.respond('You do not have to shower now but you must wash').key, 'hurry')
})
