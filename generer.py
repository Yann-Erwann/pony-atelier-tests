"""Extrait une vue des campagnes pour la consultation sans calcul sur le serveur."""
import argparse
import csv
import hashlib
import io
import json
import zipfile
from pathlib import Path

from api.atelier import GROUPS, ROOT, SCRIPTS, SHA, checked_kit

OUTPUT = ROOT / 'public' / 'donnees.js'


def generate():
    data = {}
    with zipfile.ZipFile(io.BytesIO(checked_kit())) as package:
        manifest = json.loads(package.read('manifest.json'))
        if set(manifest) != set(package.namelist()) - {'manifest.json'}:
            raise ValueError('Manifeste incomplet')
        for path, digest in manifest.items():
            if hashlib.sha256(package.read(path)).hexdigest() != digest:
                raise ValueError('Empreinte invalide pour ' + path)
        sources = {}
        for script in SCRIPTS:
            name = script + '.py'
            if script == 'rapprocher':
                raw = package.read(name)
            else:
                raw = package.read('reference/' + name)
                if raw != package.read('repetition/' + name):
                    raise ValueError('Deux versions différentes pour ' + name)
            sources[script] = raw.decode('utf-8')
        for group in GROUPS:
            records = {}
            for files in SCRIPTS.values():
                for name in files:
                    text = package.read(f'{group}/resultats/{name}').decode('utf-8-sig')
                    records[name] = (json.loads(text) if name.endswith('.json') else
                                     list(csv.reader(io.StringIO(text), delimiter=';')))
            records['empreintes.json'] = json.loads(package.read(group + '/empreintes.json'))
            data[group] = records
    payload = {'sha': SHA, 'arch': data, 'manifest': manifest, 'code': sources}
    return ('// Fichier généré avec python3 generer.py\nconst D = ' +
            json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verifier', action='store_true', help='Contrôler sans réécrire')
    args = parser.parse_args()
    content = generate()
    if args.verifier:
        if OUTPUT.read_text(encoding='utf-8') != content:
            raise SystemExit('Vue périmée. Lancer python3 generer.py')
        print('Données et scripts conformes au kit.')
    else:
        OUTPUT.write_text(content, encoding='utf-8', newline='\n')
