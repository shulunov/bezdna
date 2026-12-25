# Рисует значки приложения из пикселей спрайта мага на красном фоне. Только стандартная библиотека.
import re, struct, zlib, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
m = re.search(r"mage: \[\{(.*?)\},\s*'(.*?)'\]", (root / 'js/sprites.js').read_text(), re.S)
pal = dict(re.findall(r"(\w): '#(\w{6})'", m[1])); rows = m[2].split(); W = 20
hexc = lambda h: bytes.fromhex(h)
def px(x, y):
    i, j = x - 3, y - 3
    if 0 <= j < len(rows) and 0 <= i < 14:
        c = rows[j][i if i < 7 else 13 - i]
        if c != '.': return hexc(pal[c])
    d = ((x - 9.5) ** 2 + (y - 9.5) ** 2) ** .5
    return hexc('c9442f' if d < 6 else 'a3332a' if d < 9 else '6d1f1b')
for size in (180, 192, 512):
    raw = b''.join(b'\0' + b''.join(px(x * W // size, y * W // size) for x in range(size)) for y in range(size))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    (root / f'icons/{size}.png').write_bytes(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))
