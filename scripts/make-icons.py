# Generates the toolbar/store icons (indigo rounded square with a white padlock).
import struct, zlib, sys, os

def render(size, ss=4):
    n = size * ss
    def inside_round_rect(x, y, x0, y0, x1, y1, r):
        cx = min(max(x, x0 + r), x1 - r); cy = min(max(y, y0 + r), y1 - r)
        return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
    px = []
    for j in range(size):
        row = []
        for i in range(size):
            acc = [0, 0, 0, 0]
            for sj in range(ss):
                for si in range(ss):
                    x = (i * ss + si + 0.5) / n; y = (j * ss + sj + 0.5) / n
                    col = None
                    if inside_round_rect(x, y, 0.02, 0.02, 0.98, 0.98, 0.22):
                        col = (79, 70, 229, 255)
                        # padlock body
                        if inside_round_rect(x, y, 0.27, 0.46, 0.73, 0.82, 0.06):
                            col = (255, 255, 255, 255)
                            # keyhole
                            if (x - 0.5) ** 2 + (y - 0.6) ** 2 <= 0.045 ** 2 or (abs(x - 0.5) <= 0.018 and 0.6 <= y <= 0.72):
                                col = (79, 70, 229, 255)
                        else:
                            # shackle: ring between radius 0.12 and 0.18 centered (0.5, 0.42), upper half + legs
                            d = ((x - 0.5) ** 2 + (y - 0.40) ** 2) ** 0.5
                            if 0.115 <= d <= 0.175 and y <= 0.40:
                                col = (255, 255, 255, 255)
                            if y > 0.40 and y < 0.47 and (0.325 <= x <= 0.385 or 0.615 <= x <= 0.675):
                                col = (255, 255, 255, 255)
                    if col:
                        for k in range(4): acc[k] += col[k]
            row.append(tuple(a // (ss * ss) for a in acc))
        px.append(row)
    return px

def png(path, px):
    h = len(px); w = len(px[0])
    raw = b''.join(b'\x00' + b''.join(struct.pack('4B', *p) for p in row) for row in px)
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)

out = sys.argv[1]
for s in (16, 32, 48, 128):
    png(os.path.join(out, f'icon-{s}.png'), render(s))
