#!/usr/bin/env python3
"""Write the flip clock's clack: raw PCM, 16-bit little-endian, 22050 Hz mono.

The bar's speaker is a 6-ohm 0.8 W micro-speaker behind an NS4168 class-D amp
(DAC at 44.1 kHz). What that driver cannot do: anything below ~300 Hz (a
"thump" just flaps and distorts), and instantaneous full-scale steps (a
class-D amp turns them into a pop). The firmware's own stock sounds confirm the
voice that works: slow 10-30 ms attacks, tonal 200-450 Hz content, low RMS.

So the clack is a card slap, not a thump: band-limited noise (700-3000 Hz) with
a 5 ms fade-in and a fast decay, a short 1.1 kHz ring for the plastic body,
and a whisper of 320 Hz knock that sits just above the driver's dead zone.
"""
import math
import random
import struct

SR = 22050
DUR = 0.07  # 70 ms: the flap landing, not the motor

rnd = random.Random(42)

# filters: a DC-blocking high-pass (y = x - x_prev + R*y_prev, no offset drift),
# then a one-pole low-pass at ~3.5 kHz to keep the slap off the driver's harsh top
HP_R = math.exp(-2 * math.pi * 200 / SR)
LP_A = math.exp(-2 * math.pi * 3500 / SR)

samples = []
prev_x = 0.0
hp_y = 0.0
lp = 0.0
for i in range(int(SR * DUR)):
    t = i / SR
    # band-limited slap noise
    x = rnd.random() * 2 - 1
    hp_y = x - prev_x + HP_R * hp_y
    prev_x = x
    lp = LP_A * lp + (1 - LP_A) * hp_y
    noise = lp
    env = min(t / 0.005, 1.0) * math.exp(-t * 55)  # 5 ms attack, fast decay
    ring = math.sin(2 * math.pi * 1100 * t) * math.exp(-t * 90) * 0.35  # plastic body
    knock = math.sin(2 * math.pi * 320 * t) * math.exp(-t * 120) * 0.22  # the card's weight, above the dead zone
    v = noise * env * 0.55 + ring + knock
    # fade the last 3 ms to exactly zero: no click at the end either
    tail = (int(SR * DUR) - i) / (0.003 * SR)
    if tail < 1.0:
        v *= tail
    v = max(-1.0, min(1.0, v * 0.75))
    samples.append(int(v * 32767))

blob = struct.pack(f"<{len(samples)}h", *samples)
with open("src/sounds/flip.snd", "wb") as f:
    f.write(blob)
print(f"src/sounds/flip.snd {len(samples)} samples, {len(blob)} bytes, {DUR * 1000:.0f} ms")
