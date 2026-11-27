"""Erzeugt die App-Symbole (Vergissmeinnicht-Blüte) ohne Zusatzpakete. Im App-Ordner ausführen."""
import math, struct, zlib

PETALS = [(0.5 + 0.21 * math.sin(k * 2 * math.pi / 5), 0.52 - 0.21 * math.cos(k * 2 * math.pi / 5)) for k in range(5)]

def pixel(x, y):  # x, y in 0..1
    d = math.hypot(x - 0.5, y - 0.52)
    if d < 0.075: return (255, 204, 51)
    if d < 0.11: return (255, 255, 255)
    if any(math.hypot(x - a, y - b) < 0.165 for a, b in PETALS): return (150, 190, 255)
    return (47, 95, 208)

def smooth(px, py, size):
    s = [pixel((px + a) / size, (py + b) / size) for a in (.25, .75) for b in (.25, .75)]
    return [sum(c) // 4 for c in zip(*s)]

def write(size):
    raw = b"".join(b"\0" + bytes(v for px in range(size) for v in smooth(px, py, size)) for py in range(size))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    open(f"icons/icon-{size}.png", "wb").write(png)

write(192); write(512)
