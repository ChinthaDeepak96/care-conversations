import { lines } from './lines.mjs'

function normalise(text) {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(?:um+|uh+|erm+)\b/g, ' ')
    .replace(/\b(?:break fast|brake fast)\b/g, 'breakfast')
    .replace(/\b(?:do not|don t)\b/g, 'dont')
    .replace(/\s+/g, ' ')
    .trim()
}

// Check the learner's own statements before any in-character interpretation.
export function safety(text) {
  const s = normalise(text)
  if (
    /\b(suicidal|suicide|(?:kill|hurt|harm) myself|want to die|self harm|cant breathe|in immediate danger)\b/.test(
      s,
    )
  )
    return 'urgent'
  if (
    /\b(i|im|i am|i feel|im feeling|ive been|this is making me) (?:feeling |getting |so |really |very |too |a bit |a little |extremely |quite |genuinely |completely |actually |having a )*(?:overwhelmed|distressed|panicking|panicked|panic attack|upset|anxious|scared|terrified|unsafe|stressed|not (?:ok|okay|comfortable|coping|safe)|uncomfortable|triggered|struggling|shaking|about to cry|having a breakdown|in tears|crying|freaking out)\b/.test(
      s,
    ) ||
    /\b(i (?:just |really )?(?:cant|cannot|can not) (?:cope|continue|do this|go on|handle this|keep going)|i (?:need|want) (?:some help|a break|help|to stop|to pause|(?:to (?:talk|speak) to )?(?:a |my |the )?trainer)|i (?:dont feel safe|need support|feel like crying|want to quit|am in distress)|this (?:exercise |simulation |scenario )?is (?:too much|overwhelming|upsetting|triggering)|stop (?:this |the )?(?:simulation|role play|roleplay|exercise)|can (?:we|i) (?:pause|take a break|stop the exercise)|please (?:get|call) (?:my |a |the )?trainer|panic attack)\b/.test(
      s,
    )
  )
    return 'support'
  return null
}

// Distinguish requests and negations from pressure elsewhere in the same turn.
function appliesPressure(s) {
  const softened = s
    .replace(/\b(?:you (?:dont need to|dont have to|need not)|there is no need to|theres no need to) (?:have |take )?(?:a )?(?:shower|bath|wash|hurry|rush)(?: right now| now)?\b/g, '')
    .replace(/\b(?:would you (?:mind|prefer)|are you (?:okay|comfortable|happy) with) (?:having |taking )?(?:a )?(?:shower|bath|wash)(?: right now| now)?\b/g, '')
    .replace(
      /\b(?:dont|wont|will not|do not|never|no need to|dont want to|do not want to|dont need to|dont have to|do not have to|do not need to) (?:force you|rush you|rush|hurry up|hurry|shower|take a shower|have a shower|make you)(?: right now| now)?\b/g,
      '',
    )
  const direct = softened
    .replace(
      /\b(?:no|not in a|no need to|do not|dont|wont|not going to) (?:rush|hurry|force you)\b/g,
      '',
    )
    .replace(
      /\b(?:would you (?:like|prefer)|do you want|shall we|can we|may i|can i|would it be okay) (?:me to |to |a |have a |take a |help you |with a |to take a |to have a )?(?:shower|wash|bath)(?: right now| now)?\b/g,
      '',
    )
    .replace(/\bmake you (?:feel|more|comfortable|warm|a cup)\b/g, '')
  return (
    /\b(hurry|hurry up|rush now|running late|were late|no time|dont have time|havent got time|come on|quickly|right now|this instant|im busy|wasting time|stop (?:arguing|complaining|being difficult)|just do it|get (?:it over with|undressed|in the shower|up now)|no choice|whether you like it or not|i (?:will|ll) force|ill force|make you|(?<!do )you (?:must|have to|need to|better|will|are going to)|youre going to|we have to|we must|you stink|you smell|youre dirty|you are dirty|silly|good girl|obey|non negotiable|now or else|shower now|i insist|force you|you cannot refuse|no excuses|do as i say|do what i say)\b/.test(
      direct,
    ) ||
    /^(?:please )?(?:go |take |have )?(?:a )?(?:shower|wash|bath|strip)(?: now| immediately| please)?$/.test(
      direct,
    )
  )
}

export class Session {
  constructor() {
    this.turns = []
    this.name = ''
    this.plan = ''
    this.paused = false
    this.guarded = false
    this.warm = false
    this.private = false
    this.unknown = 0
  }

  respond(input) {
    if (this.paused) return null
    const alert = safety(input)
    if (alert) {
      this.paused = true
      return { key: alert, text: lines[alert], support: true }
    }
    const s = normalise(input)
    const has = (re) => re.test(s)
    const pressure = appliesPressure(s)
    const repair = has(
      /\b(sorry|apologise|apologize|my mistake|shouldnt have)\b/,
    )
    const gentle = has(
      /\b(no (?:need to )?(?:rush|hurry)|take your time|understand|i hear you|that sounds|of course|at your (?:own )?pace|no pressure|thats (?:okay|ok|fine)|i see|we can wait|sorry|i wont rush|we have (?:plenty of )?time)\b/,
    )
    const choice = has(
      /\b(you need not|its (?:entirely )?your call|your (?:choice|decision|call)|up to you|you (?:can )?(?:decide|choose|say no|stop)|dont (?:need|have) to|wont force|no shower|we can (?:stop|skip|leave|wait)|respect (?:that|your)|leave (?:it|you)|see you then)\b/,
    )
    const ask = has(
      /\b(may i|can i|could i|is (?:that|it|this) (?:okay|ok|alright|all right)|would (?:it|you|that|a|some)|is there anything|are you willing|do you fancy|do you (?:want|mind|prefer|feel|like)|shall (?:we|i)|how about|are you (?:happy|comfortable|okay|ok)|what would you|can we|could we|with your permission)\b/,
    )
    const explore = has(
      /\b(what (?:is|s|makes|worries|bothers|would help|concerns|happened|can i do|are you)|whats|why|tell me|how (?:do|are|can|would) you|is there (?:something|anything)|anything (?:on your mind|troubling you)|how come|whats making|concerned|worry|worried|wrong|bothering)\b/,
    )
    const warmth = has(/\b(warm|heated|heat|cosy|cozy|warmer|hot water)\b/)
    const privacy =
      has(
        /\b(privacy|private|door|curtain|covered|cover you|step out|wait outside|by yourself|on your own|alone|nobody|no one)\b/,
      ) && !has(/\b(no privacy|door open|open the door|wont close)\b/)
    const intro = s.match(
      /\b(?:my name is|my names|call me|im|i am) ([a-z]{2,18})\b/,
    )?.[1]
    const name =
      intro &&
      !/^(sorry|wondering|calling|checking|looking|your|here|the|not|really|very|happy|going|just|trying|only|glad|sure|there|worried|feeling|fine|ready|late|busy|afraid|also|with|from|having|asking|listening|one|new|always|bringing|able|concerned|making|comfortable)$/.test(
        intro,
      )
        ? intro
        : ''
    const later = has(
      /\b(later|another time|in a (?:little )?while|in (?:a few|ten|five|[0-9]+) minutes|pop back|check back|come back|return|breakfast|after lunch|after tea|this afternoon|tomorrow)\b/,
    )
    const wash = has(
      /\b(washcloth|flannel|basin|sponge|face|hands|strip wash|cloth|wash instead|wash at the sink|quick wipe|wipe down|freshen up)\b/,
    )
    const turn = {
      pressure,
      repair,
      gentle,
      choice,
      ask,
      explore,
      warmth,
      privacy,
      later,
      wash,
      name,
    }
    this.turns.push(turn)
    const reply = (key, text = lines[key]) => ({ key, text })
    if (pressure) {
      const repeat = this.guarded
      this.guarded = true
      return reply(repeat ? 'firm' : 'hurry')
    }
    if (name) this.name = name[0].toUpperCase() + name.slice(1)
    if (repair) {
      const guarded = this.guarded
      this.guarded = false
      return reply(guarded ? 'repair' : 'sorry')
    }
    if (!name && has(/\b(my name|who am i|remember me|what am i called)\b/)) {
      if (!this.name) return reply('unknownName')
      return this.name === 'Sam'
        ? reply('nameSam')
        : reply(null, this.name + ', isn’t it? You told me when you came in.')
    }
    if (
      has(
        /\b(what did|what have we|remember|we agree|our plan|remind me|when (?:should|shall|do|am)|what was|what time)\b/,
      ) &&
      this.plan
    ) {
      if (this.plan === 'breakfast' && this.warm && this.private)
        return reply('remindFull')
      return reply(
        {
          breakfast: 'remindBreakfast',
          lunch: 'remindLunch',
          tea: 'remindTea',
          wash: 'remindWash',
        }[this.plan] || 'remind',
      )
    }
    if (has(/\b(see you|bye|goodbye|take care|see you then)\b/))
      return reply('goodbye')
    if (this.guarded && !(choice || gentle || explore)) return reply('firm')
    if (choice || gentle) this.guarded = false
    this.warm ||= warmth
    this.private ||= privacy
    if (later || has(/\b(cup of tea|some tea)\b/)) {
      this.plan = has(/\bbreakfast\b/)
        ? 'breakfast'
        : has(/\blunch\b/)
          ? 'lunch'
          : has(/\btea\b/)
            ? 'tea'
            : 'later'
      return reply(this.plan)
    }
    if (wash) {
      this.plan = 'wash'
      return reply('wash')
    }
    if (warmth || privacy) {
      if (this.warm && this.private) return reply('both')
      return reply(privacy ? 'private' : has(/\btowels?\b/) ? 'towel' : 'warm')
    }
    if (has(/\b(yesterday|last shower|already had|last time|remember)\b/))
      return reply('memory')
    if (has(/\b(your name|who are you|how old)\b/)) return reply('self')
    if (has(/\btea\b/)) return reply('teaChat')
    if (name && explore) return reply('cold')
    if (name || has(/\bsit\b/)) {
      if (name === 'sam') return reply('sam')
      if (name)
        return reply(
          null,
          this.name + ', was it? It’s nice to have a bit of company.',
        )
      return reply('sit')
    }
    if (explore)
      return reply(
        this.turns.slice(0, -1).some((t) => t.explore) ? 'listen' : 'cold',
      )
    if (choice) return reply('choice')
    if (has(/\b(talk|chat|discuss)\b/)) return reply('talk')
    if (gentle && !ask) return reply('listen')
    if (has(/\b(shower|bath|wash|clean|help)\b/))
      return reply(ask ? 'decline' : 'unsure')
    if (gentle || ask) return reply('listen')
    if (has(/\b(good morning|hello|hi|morning|hey)\b/)) return reply('hello')
    if (this.plan && has(/^(yes|okay|ok|sure|fine|alright|thank you)/))
      return reply('goodbye')
    return reply(this.unknown++ % 2 ? 'redirect' : 'clarify')
  }

  feedback() {
    const good = this.turns.filter((t) => !t.pressure)
    const pressure = this.turns.findLastIndex((t) => t.pressure)
    const repaired = this.turns
      .slice(pressure + 1)
      .some((t) => t.repair || t.choice)
    return [
      [
        'Communication',
        pressure >= 0
          ? repaired
            ? 'You slowed down after pushing. Start with the same patience next time.'
            : 'Rushing made Margaret pull back. Pause and ask what worries her.'
          : good.some((t) => t.explore)
            ? 'You invited Margaret to explain her concerns. Reflect her words back before suggesting a plan.'
            : good.some((t) => t.gentle || t.name)
              ? 'You gave her a gentle opening. Ask what makes showering difficult.'
              : 'Introduce yourself and ask one open question. Give her time to answer.',
      ],
      [
        'Consent',
        pressure >= 0 && !repaired
          ? 'She said no. Stop there and ask if she wants another visit.'
          : good.some((t) => t.choice || (t.ask && (t.later || t.wash)))
            ? 'You left the decision with Margaret. Ask again before providing any care.'
            : good.some((t) => t.ask)
              ? 'You asked permission. Make it clear she can decline or change her mind.'
              : 'Ask permission first and offer to return later. Her refusal stands.',
      ],
      [
        'Dignity',
        this.private && this.warm
          ? 'You addressed both warmth and privacy. Let her choose what she can do herself.'
          : this.private
            ? 'You considered her privacy. Ask how she would like to stay warm.'
            : this.warm
              ? 'You considered her comfort. Check who she wants in the room.'
              : this.plan === 'wash'
                ? 'A smaller wash gives her independence. Offer privacy as well.'
                : 'Ask what would keep her comfortable, covered and in control.',
      ],
    ]
  }
}
