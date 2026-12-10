#!/usr/bin/env python3
"""Write the app's icons as hand-authored pixel art (white on transparent).

Edit the ART blocks below to redraw them; each '#' is a lit pixel.
Front 8x8: the two cards of a flip clock, split by the hinge gap.
Back 11x11: four cards and the hinge, like the app's own back display.
"""
import struct
import zlib

FRONT = [
    ".######.",
    ".######.",
    ".######.",
    "........",
    ".######.",
    ".######.",
    ".######.",
    "........",
]

BACK = [
    "...........",
    ".####.####.",
    ".####.####.",
    ".####.####.",
    ".####.####.",
    "...........",
    ".####.####.",
    ".####.####.",
    ".####.####.",
    ".####.####.",
    "...........",
]


def write_png(path, rows, gray=False):
    h, w = len(rows), len(rows[0])
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            lit = rows[y][x] == "#"
            raw += bytes((255, 255, 255, 255)) if not gray else (bytes((255, 255)) if lit else bytes((0, 0)))
    ct = 4 if gray else 6

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, ct, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    open(path, "wb").write(png)
    print(f"{path} {w}x{h} {'gray+alpha' if gray else 'rgba'}")


write_png("src/appmeta/icon_front_8x8.png", FRONT)
write_png("src/appmeta/icon_back_11x11.png", BACK, gray=True)
