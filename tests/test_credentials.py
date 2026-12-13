import http.client
import json
from pathlib import Path
import sys
import threading
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from credential_store import CredentialStoreError

class FakeStore:
    supported = True
    def __init__(self): self.value = ''; self.fail = False
    def load(self):
        if self.fail: raise CredentialStoreError('Credential store unavailable.')
        return self.value
    def save(self, key):
        if self.fail: raise CredentialStoreError('Credential store unavailable.')
        self.value = key
    def delete(self):
        if self.fail: raise CredentialStoreError('Credential store unavailable.')
        self.value = ''

class CredentialTests(unittest.TestCase):
    def setUp(self):
        self.store = FakeStore()
        self.start()
    def start(self):
        self.helper = server.make_server(port=0, token='test-token', credential_store=self.store)
        self.thread = threading.Thread(target=self.helper.serve_forever, daemon=True)
        self.thread.start()
    def stop(self):
        self.helper.shutdown(); self.helper.server_close(); self.thread.join()
    def tearDown(self): self.stop()
    def request(self, path, body=None, token='test-token'):
        connection = http.client.HTTPConnection('127.0.0.1',self.helper.server_port)
        connection.request('POST' if body is not None else 'GET',path,
                           json.dumps(body) if body is not None else None,
                           {'X-RMFS-Token':token,'Content-Type':'application/json'})
        response=connection.getresponse(); result=response.status,json.loads(response.read());connection.close();return result
    def test_saved_key_restores_on_restart_without_leaking(self):
        code,body=self.request('/configure',{'key':'sk-synthetic-remember','remember':True})
        self.assertEqual(code,200);self.assertNotIn('sk-',json.dumps(body))
        self.stop();self.start()
        code,health=self.request('/health')
        self.assertTrue(health['ready']);self.assertTrue(health['saved_key'])
        self.assertEqual(self.helper.api_key,'sk-synthetic-remember')
        self.assertNotIn('sk-',json.dumps(health))
    def test_forget_removes_persistent_and_memory_key(self):
        self.request('/configure',{'key':'sk-synthetic-remember','remember':True})
        self.assertEqual(self.request('/forget-key',{},token='wrong')[0],403)
        self.assertTrue(self.store.value)
        self.assertEqual(self.request('/forget-key',{})[0],200)
        self.assertEqual(self.store.value,'');self.assertEqual(self.helper.api_key,'')
        self.stop();self.start();self.assertFalse(self.request('/health')[1]['ready'])
    def test_memory_only_removes_previous_saved_key(self):
        self.request('/configure',{'key':'sk-saved','remember':True})
        self.request('/configure',{'key':'sk-memory','remember':False})
        self.assertEqual(self.store.value,'');self.assertEqual(self.helper.api_key,'sk-memory')
        self.assertFalse(self.request('/health')[1]['saved_key'])
        self.stop();self.start();self.assertFalse(self.request('/health')[1]['ready'])
    def test_store_failure_does_not_claim_saved_or_replace_active_key(self):
        self.request('/configure',{'key':'sk-memory','remember':False})
        self.store.fail=True
        self.assertEqual(self.request('/configure',{'key':'sk-new','remember':True})[0],503)
        self.assertEqual(self.helper.api_key,'sk-memory');self.assertFalse(self.helper.saved_key)
        self.assertEqual(self.request('/forget-key',{})[0],503)
        self.assertEqual(self.helper.api_key,'sk-memory')
    def test_load_failure_allows_manual_reconnect(self):
        self.stop();self.store.fail=True;self.start()
        health=self.request('/health')[1]
        self.assertFalse(health['ready']);self.assertTrue(health['credential_error'])
    def test_remember_defaults_to_supported_and_requires_boolean(self):
        self.assertEqual(self.request('/configure',{'key':'sk-test','remember':'false'})[0],400)
        self.request('/configure',{'key':'sk-test'})
        self.assertEqual(self.store.value,'sk-test')

if __name__=='__main__': unittest.main()
