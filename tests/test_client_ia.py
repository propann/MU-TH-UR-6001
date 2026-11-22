"""Scénarios client sans accès au réseau ni génération réelle."""
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts/diagnostiquer-client-ia.py'
SPEC = importlib.util.spec_from_file_location('client_ia', SCRIPT)
CLIENT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CLIENT)


class ClientTests(unittest.TestCase):
  def test_denied_socket_is_reported_as_environment_restriction(self):
    output = io.StringIO()
    with patch.object(CLIENT.socket, 'getaddrinfo', side_effect=PermissionError()), \
         contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(output):
      self.assertEqual(CLIENT.main([]), 1)
    self.assertIn('ne prouve pas une panne', output.getvalue())

  def test_invalid_or_legacy_endpoints(self):
    for address in ['file:///tmp/test', 'http://user:secret@localhost:8765/ia/',
                    'http://localhost:3333/', 'http://localhost:8765/ia/?token=test',
                    'http://localhost:8765/ia/api/chat/models']:
      with self.subTest(address=address), self.assertRaises(ValueError):
        CLIENT.endpoint(address)

  def test_never_select_embedding_or_forbidden_models(self):
    self.assertEqual(CLIENT.chat_models({'models': [
      {'name': 'embeddinggemma:latest'}, {'name': 'nomic-embed-text'},
      {'name': 'private', 'allowed': False}, {'name': 'forbidden', 'forbidden': True},
      {'name': 'embed', 'capabilities': ['embedding']},
      {'name': 'qwen3:8b'}, {'name': 'qwen3:8b'},
    ]}), ['qwen3:8b'])

  def test_partial_error_and_truncated_streams_fail(self):
    for events in [[{'type': 'delta', 'text': '42'}],
                   [{'type': 'done'}],
                   [{'type': 'error'}, {'type': 'done'}],
                   [{'type': 'delta', 'text': '42'}, {'type': 'truncated'}, {'type': 'done'}]]:
      with self.subTest(events=events), self.assertRaises(ValueError):
        CLIENT.chat_reply('\n\n'.join('data: ' + json.dumps(event) for event in events))

  def test_reset_discards_previous_round(self):
    CLIENT.chat_reply('data: {"type":"delta","text":"ancien"}\r\n\r\n'
                      'data: {"type":"reset"}\r\n\r\n'
                      'data: {"type":"delta","text":"42"}\r\n\r\n'
                      'data: {"type":"done"}\r\n\r\n')

  def scenario(self, health=None, stream=None, generate=True):
    replies = [json.dumps(health or {'ok': True, 'mode': 'obsidian'}).encode(),
               b'{"models":[{"name":"qwen3:8b"}]}',
               stream or b'data: {"type":"delta","text":"42"}\n\ndata: {"type":"done"}\n\n']
    requests = []

    class HTTP:
      def open(self, req, timeout):
        requests.append(req)
        return io.BytesIO(replies.pop(0))

    with patch.object(CLIENT.socket, 'getaddrinfo', return_value=[(2, 1, 6, '', ('192.168.2.132', 8765))]), \
         patch.object(CLIENT.socket, 'create_connection', return_value=contextlib.nullcontext()), \
         patch.object(CLIENT.urllib.request, 'build_opener', return_value=HTTP()), \
         contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
      result = CLIENT.main(['--generer'] if generate else [])
    return result, requests

  def test_real_chat_path_and_context_disabled(self):
    result, requests = self.scenario()
    self.assertEqual(result, 0)
    self.assertTrue(requests[-1].full_url.endswith('/ia/api/chat?stream=1'))
    body = json.loads(requests[-1].data)
    self.assertEqual(body['provider'], 'ollama')
    self.assertIs(body['vaultContext'], False)
    self.assertIs(body['memoryContext'], False)
    self.assertNotIn('conversationId', body)

  def test_health_success_is_not_chat_success(self):
    result, _ = self.scenario(stream=b'data: {"type":"error"}\n\n')
    self.assertEqual(result, 1)

  def test_wrong_service_stops_before_catalogue(self):
    result, requests = self.scenario(health={'ok': True, 'mode': 'legacy'})
    self.assertEqual(result, 1)
    self.assertEqual(len(requests), 1)

  def test_default_does_not_generate(self):
    result, requests = self.scenario(generate=False)
    self.assertEqual(result, 0)
    self.assertEqual(len(requests), 2)
    self.assertTrue(all(req.data is None for req in requests))
