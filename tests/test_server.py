import base64
import http.client
import json
from pathlib import Path
import sys
import threading
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server

SAMPLE = 'data:image/png;base64,' + base64.b64encode(b'\x89PNG\r\n\x1a\nsynthetic').decode()
RESULT = {'document_type': 'medical_certificate', 'fields': {k: None for k in server.FIELDS},
          'raw_text': 'SYNTHETIC TEST DOCUMENT\nNAME: TEST PILOT', 'warnings': ['Synthetic fixture only.']}
RESULT['fields']['full_name'] = 'TEST PILOT'
RESULT['fields']['medical_class'] = 'Third'

class ReaderTests(unittest.TestCase):
    def test_image_validation(self):
        self.assertEqual(server.validate_image(SAMPLE), SAMPLE)
        for value in ['https://example.com/image.png', 'data:image/png;base64,YQ==', None, 'data:text/html;base64,YQ==']:
            with self.assertRaises(ValueError): server.validate_image(value)

    def test_pdf_input(self):
        pdf = 'data:application/pdf;base64,' + base64.b64encode(b'%PDF-1.4\nsynthetic\n%%EOF').decode()
        self.assertEqual(server.validate_document(pdf), pdf)
        item = server.request_body(pdf, 'medical_certificate')['input'][0]['content'][1]
        self.assertEqual(item['type'], 'input_file')
        self.assertEqual(item['file_data'], pdf)
        self.assertEqual(item['filename'], 'document.pdf')
        self.assertEqual(item['detail'], 'high')
        for value in ['data:application/pdf;base64,YQ==', 'data:application/pdf;base64,' + base64.b64encode(b'%PDF-1.4 truncated').decode()]:
            with self.assertRaises(ValueError): server.validate_document(value)

    def test_request_is_private_and_structured(self):
        body = server.request_body(SAMPLE, 'medical_certificate')
        self.assertFalse(body['store'])
        self.assertTrue(body['text']['format']['strict'])
        self.assertNotIn('tools', body)
        self.assertEqual(body['input'][0]['content'][1]['image_url'], SAMPLE)

    def test_completed_response(self):
        payload = {'status':'completed','output':[{'type':'message','content':[{'type':'output_text','text':json.dumps(RESULT)}]}]}
        self.assertEqual(server.parse_response(payload), RESULT)

    def test_refusal_incomplete_and_malformed(self):
        for payload in [{'status':'incomplete'}, {'status':'completed','output':[{'content':[{'type':'refusal'}]}]},
                        {'status':'completed','output':[{'content':[{'type':'output_text','text':'{}'}]}]}]:
            with self.assertRaises(ValueError): server.parse_response(payload)

class MemoryOnlyStore:
    supported = False
    def load(self): return ''
    def delete(self): pass

class TransportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.calls = []
        def mock(key,image,kind):
            cls.calls.append(kind)
            return RESULT
        cls.server = server.make_server(port=0, key='sk-synthetic-test-key', token='test-pairing', extractor=mock, credential_store=MemoryOnlyStore())
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True); cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown(); cls.server.server_close(); cls.thread.join()

    def request(self, path, data=None, token='test-pairing', origin='chrome-extension://'+'a'*32, host=None):
        c = http.client.HTTPConnection('127.0.0.1',self.server.server_port,timeout=5)
        headers={'X-RMFS-Token':token,'Origin':origin,'Content-Type':'application/json'}
        if host: headers['Host']=host
        c.request('POST' if data is not None else 'GET',path,body=json.dumps(data) if data is not None else None,headers=headers)
        response=c.getresponse(); result=(response.status,json.loads(response.read())); c.close(); return result

    def test_extract_and_health(self):
        self.assertEqual(self.request('/health')[0],200)
        code,result=self.request('/extract',{'image':SAMPLE,'kind':'medical_certificate'})
        self.assertEqual(code,200); self.assertEqual(result['result'],RESULT)
        self.assertNotIn('key',json.dumps(result))

    def test_denies_websites_and_bad_token(self):
        self.assertEqual(self.request('/health',token='bad')[0],403)
        self.assertEqual(self.request('/health',origin='https://example.com')[0],403)
        self.assertEqual(self.request('/health',host='evil.example')[0],403)

    def test_invalid_images_never_reach_provider(self):
        before=len(self.calls)
        self.assertEqual(self.request('/extract',{'image':'https://evil.example/a','kind':'auto'})[0],400)
        self.assertEqual(len(self.calls),before)

    def test_key_is_not_returned(self):
        code, result=self.request('/configure',{'key':'sk-new-synthetic-key'})
        self.assertEqual((code,result),(200,{'ready':True}))
        self.assertNotIn('sk-',json.dumps(self.request('/health')))

if __name__ == '__main__': unittest.main()
