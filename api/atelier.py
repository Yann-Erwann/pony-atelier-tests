"""API PONY. Lance exclusivement les programmes du kit figé et vérifié."""
import base64
import csv
import hashlib
import hmac
import io
import json
import os
import platform
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import zipfile
from datetime import datetime, timezone
from http import HTTPStatus
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
KIT = ROOT / 'public' / 'pony.zip'
SHA = '7f8109372447a6d38e232943e53124cb1078941d0595fa0ca83757c48aa0dad8'
SCRIPTS = {
    'verifier': ('bilan.json', 'concurrence.csv', 'ST-04.json'),
    'charge': ('charge.json',),
    'carte': ('carte.json', 'carte_ensemble.json', 'carte_fenetre.json'),
    'budget': ('scenarios.csv', 'budget_18_mois.csv', 'couts_ajoutes.csv'),
    'integrite': (),
    'rapprocher': (),
}
GROUPS = ('reference', 'repetition')
BUSY = threading.BoundedSemaphore(1)

def checked_kit():
    archive = KIT.read_bytes()
    if not hmac.compare_digest(hashlib.sha256(archive).hexdigest(), SHA):
        raise RuntimeError('Le kit ne correspond plus au lot de référence.')
    return archive


def execute(script, campaign):
    if script not in SCRIPTS or campaign not in GROUPS:
        raise ValueError('Choix inconnu')
    start = time.monotonic()
    stamp = datetime.now(timezone.utc).isoformat(timespec='seconds')
    archive = checked_kit()
    # Ne jamais utiliser un fichier téléversé. Les sorties ne sont pas partagées.
    with tempfile.TemporaryDirectory(prefix='pony-') as name:
        work = Path(name)
        with zipfile.ZipFile(io.BytesIO(archive)) as files:
            files.extractall(work)
        cwd = work if script == 'rapprocher' else work / campaign
        outdir = cwd / 'resultats'
        # Une sortie ancienne ne doit jamais pouvoir passer pour une nouvelle.
        if SCRIPTS[script]:
            for f in outdir.iterdir():
                f.unlink()
        env = {'TMPDIR': name, 'TEMP': name, 'TMP': name, 'HOME': name,
               'LANG':'C.UTF-8', 'PYTHONUTF8':'1', 'PYTHONDONTWRITEBYTECODE':'1'}
        for key in ('SYSTEMROOT', 'WINDIR', 'PATH', 'LD_LIBRARY_PATH', 'DYLD_LIBRARY_PATH'):
            if key in os.environ:
                env[key] = os.environ[key]
        proc = subprocess.run(
            [sys.executable,'-I','-B','-X','utf8',script+'.py'],cwd=cwd,
            stdin=subprocess.DEVNULL, capture_output=True, timeout=255 if script=='charge' else 35,
            env=env, encoding='utf-8', errors='replace', check=False)
        msg = proc.stdout.strip().replace(name,'[dossier temporaire]')[:12000]
        if proc.returncode:
            # Aucun chemin du serveur ni trace interne dans la réponse.
            raise RuntimeError('Le programme a signalé un écart ou une erreur. Les mesures ne sont pas validées.')
        result = {'script':script, 'campaign':campaign, 'utc':stamp,
                  'python':platform.python_version(), 'sqlite':sqlite3.sqlite_version,
                  'system':platform.system(), 'log':msg, 'data':{}, 'sha256_kit':SHA}
        data = result['data']
        if SCRIPTS[script]:
            for file in SCRIPTS[script]:
                fp = outdir / file
                if not fp.is_file():
                    raise RuntimeError('La sortie attendue est absente.')
                if file.endswith('.json'):
                    data[file]=json.loads(fp.read_text(encoding='utf-8'))
                else:
                    with fp.open(encoding='utf-8-sig',newline='') as h:
                        data[file]=list(csv.reader(h,delimiter=';'))
            if script=='charge' and len(data['charge.json']['series'])!=3:
                raise RuntimeError('Les trois séries doivent être terminées.')
        result['elapsed'] = round(time.monotonic()-start,3)
        buf=io.BytesIO()
        with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
            meta = {k:v for k,v in result.items() if k not in ('data','log')}
            z.writestr('execution.json',json.dumps(meta,ensure_ascii=False,indent=2))
            z.writestr('journal.txt',msg+'\n')
            if SCRIPTS[script]:
                for f in sorted(outdir.iterdir()):
                    if f.is_file() and f.suffix in ('.csv','.json'):
                        z.write(f, 'resultats/'+f.name)
        result['zip']=base64.b64encode(buf.getvalue()).decode('ascii')
        return result

def dispatch(environ):
    """Le serveur local signale explicitement ses requêtes via une clé interne WSGI."""
    local = environ.get('pony.local') is True
    key = os.environ.get('PONY_RUN_KEY', '')
    method = environ['REQUEST_METHOD']
    if method == 'GET':
        checked_kit()
        return 200, {
            'service': 'pony-v1', 'python': platform.python_version(),
            'sqlite': sqlite3.sqlite_version, 'host': 'Local' if local else 'Vercel',
            'locked': bool(key), 'longRun': local or bool(key), 'kit': SHA
        }
    if method != 'POST':
        return 405, {'error': 'Utilisez GET ou POST.'}
    if environ.get('HTTP_SEC_FETCH_SITE') not in ('same-origin', 'none', None):
        return 403, {'error': 'Ouvrez directement la page PONY.'}
    content_type = environ.get('CONTENT_TYPE', '').split(';')[0].lower().strip()
    if content_type != 'application/json' or environ.get('HTTP_TRANSFER_ENCODING'):
        return 415, {'error': 'Une requête JSON est requise.'}
    if key and not hmac.compare_digest(environ.get('HTTP_X_PONY_KEY', '').encode(), key.encode()):
        return 401, {'error': 'Code d’accès incorrect.'}
    try:
        size = int(environ.get('CONTENT_LENGTH') or '0')
        if not 1 <= size <= 256:
            return 413, {'error': 'Requête vide ou trop longue.'}
        obj = json.loads(environ['wsgi.input'].read(size))
        if not isinstance(obj, dict) or set(obj) != {'script', 'campaign'}:
            return 400, {'error': 'Deux paramètres sont attendus.'}
        script, campaign = obj['script'], obj['campaign']
        if not isinstance(script, str) or script not in SCRIPTS or campaign not in GROUPS:
            return 400, {'error': 'Script ou campagne inconnu.'}
    except (ValueError, TypeError):
        return 400, {'error': 'Requête illisible.'}
    if script == 'charge' and not local and not key:
        return 403, {'error': 'Le test de trois minutes nécessite un accès protégé. Utilisez le kit local.'}
    if not BUSY.acquire(blocking=False):
        return 429, {'error': 'Une exécution occupe cette instance. Réessayez après sa fin.'}
    try:
        return 200, execute(script, campaign)
    finally:
        BUSY.release()


def app(environ, start_response):
    """Application WSGI de la fonction /api/atelier."""
    try:
        status, payload = dispatch(environ)
    except subprocess.TimeoutExpired:
        status, payload = 504, {'error': 'Temps de calcul dépassé. Relancez le script sur votre poste.'}
    except RuntimeError as err:
        status, payload = 422, {'error': str(err)}
    except Exception:
        status, payload = 500, {'error': 'Calcul indisponible. Vérifiez Python et la présence du kit sur le serveur.'}
    body = json.dumps(payload, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
    headers = [
        ('Content-Type', 'application/json; charset=utf-8'), ('Content-Length', str(len(body))),
        ('Cache-Control', 'private, no-store'), ('X-Content-Type-Options', 'nosniff')
    ]
    if status == 405:
        headers.append(('Allow', 'GET, POST'))
    start_response(f'{status} {HTTPStatus(status).phrase}', headers)
    return [body]
