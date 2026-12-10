#!/usr/bin/env python3
"""Write the flip clock's clack: raw PCM, 16-bit little-endian, 22050 Hz mono.

The bar's .snd files are headerless PCM — the firmware's stock sounds pin the
format (calendar_event_starts.snd is exactly 3.00s = 132300 bytes at this rate).

A split-flap clack is a slap of card on stop: a click of noise, a plastic body
ringing at two decaying pitches, and a low thump underneath.
"""
import math
import random
import struct

SR = 22050
DUR = 0.095  # ~95 ms: long enough to land, short enough for once a minute

rnd = random.Random(42)
samples = []
for i in range(int(SR * DUR)):
    t = i / SR
    click = (rnd.random() * 2 - 1) * math.exp(-t * 400) * 0.9  # the slap
    ring = (
        math.sin(2 * math.pi * 550 * t) * math.exp(-t * 70) * 0.5
        + math.sin(2 * math.pi * 1400 * t) * math.exp(-t * 95) * 0.35
    )  # the plastic body
    thump = math.sin(2 * math.pi * 130 * t) * math.exp(-t * 60) * 0.6  # the card's weight
    v = max(-1.0, min(1.0, (click + ring + thump) * 0.85))
    samples.append(int(v * 32767))

blob = struct.pack(f"<{len(samples)}h", *samples)
with open("src/sounds/flip.snd", "wb") as f:
    f.write(blob)
print(f"src/sounds/flip.snd {len(samples)} samples, {len(blob)} bytes, {DUR * 1000:.0f} ms")
