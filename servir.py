"""Lanceur local de l’atelier sur la boucle locale uniquement."""
import argparse
import webbrowser
from socketserver import ThreadingMixIn
from wsgiref.simple_server import WSGIServer, make_server

from api.atelier import ROOT, app


class LocalServer(ThreadingMixIn, WSGIServer):
    daemon_threads = True


def local(environ, start_response):
    path = environ.get('PATH_INFO', '')
    if path == '/api/atelier':
        environ['pony.local'] = True
        return app(environ, start_response)
    if path == '/':
        path = '/index.html'
    file = ROOT / 'public' / path.lstrip('/')
    types = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
             '.svg': 'image/svg+xml', '.zip': 'application/zip'}
    if (environ['REQUEST_METHOD'] not in ('GET', 'HEAD') or path != '/' + file.name
            or file.suffix not in types or file.is_symlink() or not file.is_file()):
        start_response('404 Not Found', [('Content-Type', 'text/plain')])
        return [b'Page inconnue.']
    raw = file.read_bytes()
    mime = types[file.suffix]
    if mime.startswith('text/'):
        mime += '; charset=utf-8'
    start_response('200 OK', [
        ('Content-Type', mime), ('Content-Length', str(len(raw))),
        ('Cache-Control', 'no-store'), ('X-Content-Type-Options', 'nosniff'),
        ('X-Frame-Options', 'DENY'), ('Referrer-Policy', 'no-referrer')
    ])
    return [raw if environ['REQUEST_METHOD'] == 'GET' else b'']


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('port', type=int, nargs='?', default=8765)
    parser.add_argument('--sans-navigateur', action='store_true')
    args = parser.parse_args()
    with make_server('127.0.0.1', args.port, local, server_class=LocalServer) as site:
        url = f'http://127.0.0.1:{site.server_port}/'
        print(f'Atelier PONY • {url} • Ctrl+C pour arrêter', flush=True)
        if not args.sans_navigateur:
            webbrowser.open(url)
        try:
            site.serve_forever()
        except KeyboardInterrupt:
            pass
