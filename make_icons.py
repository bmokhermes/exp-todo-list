from PIL import Image, ImageDraw
import os
base = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(base, 'icons')
os.makedirs(out, exist_ok=True)

def make(size, path, maskable=False):
    s = size * 4
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    bg = (15, 118, 110, 255)
    if maskable:
        d.rectangle([0, 0, s, s], fill=bg)
        pad, rad = s * 0.20, s * 0.06
    else:
        pad, rad = 0, s * 0.22
        d.rounded_rectangle([pad, pad, s - pad, s - pad], radius=rad, fill=bg)
    # checklist glyph: check + line, check + line, line (scaled)
    kx, ky = s * 0.30, s * 0.26
    lw = max(4, s // 36)
    white = (255, 255, 255, 255)
    def check(cx, cy, u):
        d.line([(cx, cy), (cx + u * .45, cy + u * .45), (cx + u, cy - u * .55)], fill=white, width=lw, joint='curve')
        d.line([(cx + u * .42, cy + u * .42), (cx + u * .45, cy + u * .45)], fill=white, width=lw)
    u = s * 0.13
    for ry in (ky + s * 0.11, ky + s * 0.33):
        check(kx, ry, u)
        d.line([(kx + u * 1.35, ry), (s * 0.72 if not maskable else s * 0.68, ry)], fill=white, width=lw)
    check(kx, ky + s * 0.55, u)
    img = img.resize((size, size), Image.LANCZOS)
    img.save(path)
    print(path, img.size)

make(192, os.path.join(out, 'icon-192.png'))
make(512, os.path.join(out, 'icon-512.png'))
make(512, os.path.join(out, 'icon-maskable-512.png'), maskable=True)
make(180, os.path.join(out, 'apple-touch-icon.png'))
