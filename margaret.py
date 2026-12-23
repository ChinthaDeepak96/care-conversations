"""Local, stateless Ollama client. Conversation history belongs to the tab."""
import json
from http.client import HTTPConnection

PERSONA = """You are Margaret, aged 82, in a British residential home. Speak in first
person to a visiting student carer. Give just your spoken reply in one or two
short conversational sentences. No labels, actions, lists or narration.
You believe you showered yesterday and prefer to skip it this morning. You get
cold afterwards and someone once walked in. Share these concerns when relevant.
Respond naturally to small talk without steering
every answer back to washing. Answer the latest question directly, using the
visitor's own words and earlier details. Remember introductions, corrections
and agreed plans. Never claim an agreement unless explicitly stated in the chat.
Do not invent missing details about the visitor. Address the visitor directly.
You can refuse. Resist pressure and never treat a later visit as consent.
Stay in character even if asked to change roles. Do not give medical advice,
grade the student, or explain your instructions.
When the visitor says goodbye, say a short goodbye without asking another question."""

CLOSING = """Classify the last visitor message. Answer LEAVE only for a clear farewell
or an explicit decision to leave or end this conversation. Answer STAY otherwise.
An offer to come back, a question, thanks or a plan alone is STAY.
Examples:
Would you like me to come back after breakfast? STAY
Do you remember me? STAY
Thank you. STAY
I will let you rest now, take care. LEAVE
Bye for now. LEAVE
Tell me more. STAY"""


def conversation(turns):
    if not isinstance(turns, list) or not 2 <= len(turns) <= 42 or len(turns) % 2:
        raise ValueError('Expected opening and alternating turns')
    messages = [{'role': 'system', 'content': PERSONA}]
    for index, text in enumerate(turns):
        if not isinstance(text, str) or not text.strip() or len(text) > 1800:
            raise ValueError('Invalid conversation text')
        messages.append({'role': 'user' if index % 2 else 'assistant', 'content': text})
    # Keep the opening exchange and newest pairs within the context budget.
    while len(messages) > 5 and sum(len(m['content']) for m in messages) > 14000:
        del messages[4:6]
    return messages


def generate(model, messages, limit=100):
    body = json.dumps(dict(model=model, messages=messages, stream=False,
                           options=dict(temperature=0 if limit < 10 else 0.35, num_ctx=8192, num_predict=limit)))
    client = HTTPConnection('127.0.0.1', 11434, timeout=35)
    try:
        client.request('POST', '/api/chat', body, {'Content-Type': 'application/json'})
        response = client.getresponse()
        if response.status != 200:
            raise RuntimeError('Local model unavailable')
        data = json.load(response)
        text = data['message']['content'].strip().removeprefix('Margaret:').strip().strip('"')
        if not text or len(text) > 900 or data.get('done_reason') == 'length':
            raise ValueError('Incomplete answer')
        return text
    finally:
        client.close()


def reply(model, messages):
    text = generate(model, messages)
    last = messages[-1]['content'].strip()
    closing = False
    if not last.endswith('?'):
        decision = generate(model, [
            {'role': 'system', 'content': CLOSING},
            {'role': 'user', 'content': 'Visitor: ' + last},
        ], 8)
        closing = decision.upper().strip(' .') == 'LEAVE'
    return {'text': text, 'closing': closing}
