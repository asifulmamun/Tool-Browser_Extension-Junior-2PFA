"""Make the extension icons from the project logo (docs/assets/logo-source.png).

The padlock mark is cut out of the full logo and set on a white rounded tile, because the
"junior 2PFA" wordmark cannot be read at 16-48 px. Requires Pillow: pip install pillow.
Usage: python3 scripts/make-icons.py [path/to/logo-source.png]
"""
import os, sys
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'assets', 'logo-source.png')
MARK_BOX = (258, 236, 852, 702)  # padlock + swoosh in the 1254 px source logo

def tile(size):
    big = 1024
    src = Image.open(SRC).convert('RGB')
    mark = src.crop(MARK_BOX)
    out = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    mask = Image.new('L', (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=int(big * .22), fill=255)
    white = Image.new('RGBA', (big, big), (255, 255, 255, 255))
    out.paste(white, (0, 0), mask)
    w, h = mark.size
    s = big * .84 / max(w, h)
    mark = mark.resize((int(w * s), int(h * s)), Image.LANCZOS)
    out.paste(mark, ((big - mark.width) // 2, (big - mark.height) // 2 + int(big * .01)))
    out.putalpha(mask)
    return out.resize((size, size), Image.LANCZOS)

out = os.path.join(ROOT, 'src', 'icons')
for s in (16, 32, 48, 128):
    tile(s).save(os.path.join(out, f'icon-{s}.png'), optimize=True)
print('icons written to', out)
