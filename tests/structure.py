"""静态检查，不依赖浏览器和第三方 Python 包。"""
from html.parser import HTMLParser
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
ids, references, scripts = set(), set(), []


class Page(HTMLParser):
    in_script = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        assert tag != 'style' and 'style' not in a
        assert not any(k.startswith('on') for k in a), attrs
        if tag == 'script':
            self.in_script = True
            assert a.get('type') == 'module'
            scripts.append(a['src'])
        if 'id' in a:
            assert a['id'] not in ids
            ids.add(a['id'])
        for name in (a.get('id', '') + ' ' + a.get('class', '')).split():
            assert re.fullmatch('[a-z][a-z0-9]*(-[a-z0-9]+)+', name), name
        for attr in ('for', 'aria-describedby', 'aria-labelledby', 'aria-controls'):
            references.update(a.get(attr, '').split())
        for attr in ('src', 'href'):
            path = a.get(attr, '')
            if path.startswith('./'):
                assert (root / path).is_file(), path
            elif path.startswith('#'):
                references.add(path[1:])

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_script = False

    def handle_data(self, data):
        assert not self.in_script or not data.strip()


Page().feed((root / 'index.html').read_text())
assert scripts == ['./js/main.js']
assert not references - ids, references - ids
assert {p.name for p in (root / 'css').glob('*.css')} == {'base.css', 'layout.css', 'components.css'}
visited = set()


def visit(path, parents):
    assert path not in parents, parents + [path]
    if path in visited:
        return
    source = path.read_text()
    assert len(source.splitlines()) <= 400, path
    for dep in re.findall(r'''^import\s+(?:[^;]*?\s+from\s+)?['"]([^'"]+)['"]''', source, re.M):
        assert dep.startswith('.'), dep
        visit((path.parent / dep).resolve(), parents + [path])
    visited.add(path)


visit(root / 'js/main.js', [])
assert visited == set((root / 'js').rglob('*.js')), set((root / 'js').rglob('*.js')) - visited
print('PASS', len(ids), 'IDs,', len(visited), 'modules')
