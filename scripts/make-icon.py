#!/usr/bin/env python3
"""Paints the app icon (a glowing hexagon level badge with rising stat bars) into resources/icon.png.
Uses only Python's standard library. Run: python3 scripts/make-icon.py"""
import math, struct, zlib, os

S = 256
c = S / 2
img = [[(0, 0, 0, 0) for _ in range(S)] for _ in range(S)]


def in_hex(x, y, r):
    # Pointy-top hexagon centred on (c, c).
    dx, dy = abs(x - c), abs(y - c)
    return dy <= r and dx <= r * math.sqrt(3) / 2 and dx * 0.5 + dy * math.sqrt(3) / 2 <= r * math.sqrt(3) / 2


cyan = (56, 217, 255)
bars = [(0.30, (255, 107, 107)), (0.48, (255, 169, 77)), (0.66, (105, 219, 124)), (0.84, (56, 217, 255))]
for y in range(S):
    for x in range(S):
        px = x + 0.5
        py = y + 0.5
        if in_hex(px, py, 120):
            if not in_hex(px, py, 110):
                img[y][x] = cyan + (255,)  # border
                continue
            # dark background with a soft cyan glow toward the middle
            d = math.hypot(px - c, py - c) / 110
            g = max(0.0, 1 - d) ** 2
            col = [int(6 + 40 * g * k / 255) for k in cyan]
            img[y][x] = tuple(col) + (255,)
            # four rising bars
            for i, (h, bc) in enumerate(bars):
                left = 62 + i * 36
                top = 190 - h * 130
                if left <= px <= left + 24 and top <= py <= 190:
                    img[y][x] = bc + (255,)
        else:
            # outer glow
            for r, a in ((126, 90), (132, 40)):
                if in_hex(px, py, r):
                    img[y][x] = cyan + (a,)
                    break

raw = b''.join(b'\x00' + bytes(v for p in row for v in p) for row in img)


def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)


png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', S, S, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
out = os.path.join(os.path.dirname(__file__), '..', 'resources', 'icon.png')
open(out, 'wb').write(png)
print('wrote', os.path.normpath(out))
