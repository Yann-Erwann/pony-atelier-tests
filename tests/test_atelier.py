"""Tests reproductibles, sans accès réseau ni paquet tiers."""
import base64
import hashlib
import io
import json
import os
import subprocess
import unittest
import zipfile
from unittest.mock import patch
from wsgiref.util import setup_testing_defaults

import generer
from api import atelier
from servir import local


def request(script=None, campaign='reference', *, hosted=False, key='', raw=None,
            path='/api/atelier', method=None, mime='application/json', site='same-origin'):
    env = {}
    setup_testing_defaults(env)
    if script is not None:
        raw = json.dumps({'script': script, 'campaign': campaign}).encode()
    env.update({
        'REQUEST_METHOD': method or ('POST' if raw is not None else 'GET'),
        'CONTENT_TYPE': mime, 'CONTENT_LENGTH': str(len(raw or b'')),
        'wsgi.input': io.BytesIO(raw or b''), 'PATH_INFO': path,
        'HTTP_X_PONY_KEY': key, 'HTTP_SEC_FETCH_SITE': site,
    })
    response = {}
    def start(status, headers):
        response['code'] = int(status.split()[0])
        response['headers'] = dict(headers)
    body = b''.join((atelier.app if hosted else local)(env, start))
    if path == '/api/atelier':
        assert response['headers']['Cache-Control'] == 'private, no-store'
        body = json.loads(body)
    return response['code'], body


@patch.dict(os.environ, {'PONY_RUN_KEY': ''})
class Atelier(unittest.TestCase):
    def test_archives(self):
        self.assertEqual(generer.generate(), generer.OUTPUT.read_text(encoding='utf-8'))
        self.assertEqual(hashlib.sha256(atelier.KIT.read_bytes()).hexdigest(), atelier.SHA)
        with zipfile.ZipFile(atelier.KIT) as z:
            self.assertEqual(len(json.loads(z.read('manifest.json'))), 50)
            self.assertIsNone(z.testzip())

    def test_routes(self):
        self.assertTrue(request()[1]['longRun'])
        self.assertFalse(request(hosted=True)[1]['longRun'])
        self.assertEqual(request(method='DELETE')[0], 405)
        for file in ('/', '/donnees.js', '/mobilite.svg', '/pony.zip', '/atelier.css',
                     '/vues.js', '/etat.js', '/details.js', '/actions.js', '/icones.js',
                     '/modele-budget.js', '/budget.js', '/budget.css'):
            self.assertEqual(request(path=file)[0], 200, file)
        for path in ('/../servir.py', '/api/atelier.py', '/.env', '/inconnu'):
            self.assertEqual(request(path=path)[0], 404)

    def test_invalid_inputs(self):
        for raw in (b'{', b'[]', b'{"script":"budget"}',
                    b'{"script":"carte","campaign":"reference","extra":0}'):
            self.assertEqual(request(raw=raw)[0], 400)
        for bad in (None, 'inconnu', 'test.py', ['carte'], '../carte'):
            if bad is not None:
                self.assertEqual(request(bad)[0], 400)
            self.assertEqual(request('budget', bad)[0], 400)
        self.assertEqual(request(raw=b' ' * 257)[0], 413)
        self.assertEqual(request('budget', mime='text/plain')[0], 415)
        self.assertEqual(request('carte', site='cross-site')[0], 403)

    def test_access(self):
        self.assertEqual(request('charge', hosted=True)[0], 403)
        with patch.dict(os.environ, {'PONY_RUN_KEY': 'exemple-reserve-aux-tests'}):
            info = request(hosted=True)[1]
            self.assertTrue(info['locked'] and info['longRun'])
            self.assertNotIn(os.environ['PONY_RUN_KEY'], json.dumps(info))
            self.assertEqual(request('charge', hosted=True)[0], 401)
            self.assertEqual(request('budget', key='incorrect')[0], 401)
            self.assertEqual(request('carte', hosted=True, key=os.environ['PONY_RUN_KEY'])[0], 200)

    def test_reject_modified_kit(self):
        with patch.object(atelier, 'SHA', '0' * 64):
            self.assertEqual(request()[0], 422)
            self.assertEqual(request('carte')[0], 422)

    def test_busy_and_timeout(self):
        with atelier.BUSY:
            self.assertEqual(request('carte')[0], 429)
        with patch.object(atelier, 'execute', side_effect=subprocess.TimeoutExpired('test', 1)):
            self.assertEqual(request('budget')[0], 504)
        self.assertTrue(atelier.BUSY.acquire(blocking=False))
        atelier.BUSY.release()

    def run_script(self, name, group='reference'):
        status, r = request(name, group)
        self.assertEqual(status, 200, r.get('error'))
        self.assertEqual(r['sha256_kit'], atelier.SHA)
        self.assertEqual(r['campaign'], group)
        self.assertEqual(r['script'], name)
        self.assertTrue(r['log'])
        self.assertLess(len(json.dumps(r).encode()), 4_500_000)
        with zipfile.ZipFile(io.BytesIO(base64.b64decode(r['zip']))) as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(json.loads(z.read('execution.json'))['script'], name)
            self.assertEqual(z.read('journal.txt').decode().strip(), r['log'])
            for file in atelier.SCRIPTS[name]:
                self.assertIn('resultats/' + file, z.namelist())
            if name == 'charge':
                self.assertEqual(len([s for s in z.namelist() if s.endswith('.csv')]), 6)
            elif name in ('integrite', 'rapprocher'):
                self.assertEqual(len(z.namelist()), 2)
            else:
                self.assertEqual(len(z.namelist()), 2 + len(atelier.SCRIPTS[name]))
        return r

    def test_business(self):
        d = self.run_script('verifier')['data']
        self.assertEqual(d['bilan.json']['nombre'], 161)
        self.assertEqual(d['bilan.json']['echecs'], 0)
        pairs = d['concurrence.csv'][1:]
        self.assertEqual(len(pairs), 100)
        self.assertTrue(all(int(r[2])+int(r[4]) == int(r[5]) == 1 for r in pairs))
        self.assertEqual([x['erreurs'] for x in d['ST-04.json']], [3, 0, 2])

    def test_budget(self):
        d = self.run_script('budget', 'repetition')['data']
        self.assertEqual(len(d['budget_18_mois.csv']), 145)
        self.assertEqual(len(d['scenarios.csv']), 9)
        self.assertEqual(d['scenarios.csv'][1][4], '2740,00')
        self.assertEqual(d['scenarios.csv'][3][4:7], ['-33467,18', '65859,47', '14'])

    def test_map(self):
        d = self.run_script('carte')['data']
        self.assertEqual(d['carte.json']['visibles'], 40)
        self.assertEqual(d['carte.json']['pourcentage'], 85.9)
        self.assertEqual(d['carte_fenetre.json'], [v for v in d['carte_ensemble.json']
                         if 4 <= v['x'] < 12 and 3 <= v['y'] < 8])

    def test_integrity(self):
        for c in atelier.GROUPS:
            self.assertIn('23 fichiers', self.run_script('integrite', c)['log'])

    def test_crosscheck(self):
        self.assertIn('144 flux', self.run_script('rapprocher')['log'])

    @unittest.skipUnless(os.environ.get('PONY_TEST_LONG') == '1', 'Test de trois minutes sur demande')
    def test_charge(self):
        series = self.run_script('charge')['data']['charge.json']['series']
        self.assertEqual([s['parc'] for s in series], [280, 280, 450])
        self.assertEqual([s['commits'] for s in series], [8624, 8624, 13860])
        self.assertTrue(all(s['limite_locale_ok'] and s['lectures'] == 1136 for s in series))


if __name__ == '__main__':
    unittest.main()
