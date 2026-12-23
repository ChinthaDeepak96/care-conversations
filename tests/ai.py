"""Run with python3 -m unittest discover -s tests -p ai.py"""
import unittest
from unittest.mock import patch
from margaret import conversation, reply


class ConversationTests(unittest.TestCase):
    def test_history_is_bounded_and_keeps_first_exchange(self):
        turns = [str(i) * 450 for i in range(42)]
        messages = conversation(turns)
        self.assertEqual(messages[1]['content'], turns[0])
        self.assertEqual(messages[2]['content'], turns[1])
        self.assertEqual(messages[-1]['content'], turns[-1])
        self.assertLess(len(messages), 43)
        self.assertEqual(messages[-1]['role'], 'user')

    def test_question_keeps_listening(self):
        with patch('margaret.generate', return_value='That sounds lovely.') as model:
            result = reply('test', conversation(['Hello', 'Should I come back later?']))
            self.assertFalse(result['closing'])
            self.assertEqual(model.call_count, 1)

    def test_farewell(self):
        with patch('margaret.generate', side_effect=['Goodbye, Sam.', 'LEAVE']):
            result = reply('test', conversation(['Hello', 'Bye for now.']))
            self.assertTrue(result['closing'])

    def test_invalid_turns(self):
        for turns in [[], ['Hello'], ['Hi', {}], ['Hi', ' ']]:
            with self.assertRaises(ValueError):
                conversation(turns)
