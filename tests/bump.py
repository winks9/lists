"""Sets the version everywhere it appears: python3 tests/bump.py 0.13.1"""
import os, re, sys
A = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); new = sys.argv[1]
assert re.fullmatch(r'\d+\.\d+\.\d+', new)
for f, before in (('app.js', "VERSION = '"), ('sw.js', "VERSION = '"), ('style.css', '/* Tote '), ('index.html', 'name="version" content="')):
    s = open(f'{A}/{f}').read()
    s, n = re.subn(re.escape(before) + r'\d+\.\d+\.\d+', before + new, s, count=1)
    assert n == 1, f
    open(f'{A}/{f}', 'w').write(s)
