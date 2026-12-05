"""Title-page loop: a cleaner, more vibrant plate with sharp four-point glints.

The supplied GIF drifts soft round dust over the picture, which dulls it. The
per-pixel median of its frames removes the moving dust, then colour is lifted
and crisp star glints twinkle over the brightest lights.
"""
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter


def _plate(frames):
    stack = np.stack([np.asarray(f, dtype=np.uint8) for f in frames])
    return Image.fromarray(np.median(stack, axis=0).astype(np.uint8))


def _vibrant(img):
    img = ImageEnhance.Color(img).enhance(1.35)
    img = ImageEnhance.Contrast(img).enhance(1.12)
    return ImageEnhance.Brightness(img).enhance(1.08)


def _anchors(plate, count=16, seed=7):
    """Brightest, well-spread points inside the window (right 64% of the frame)."""
    a = np.asarray(plate.convert("L").filter(ImageFilter.GaussianBlur(2)), dtype=float)
    h, w = a.shape
    x0, y1 = round(w * 0.37), round(h * 0.80)
    ys, xs = np.mgrid[0:h, 0:w]
    score = a.copy()
    score[:, :x0] = 0
    score[y1:, :] = 0
    pts = []
    for _ in range(count * 40):
        i = int(np.argmax(score))
        y, x = divmod(i, w)
        if score[y, x] < 140:
            break
        pts.append((x, y))
        score[(xs - x) ** 2 + (ys - y) ** 2 < 70 ** 2] = 0
        if len(pts) >= count:
            break
    random.Random(seed).shuffle(pts)
    return pts


def _glint(draw, x, y, size, alpha):
    """A sharp four-point star: long thin cross, small bright core."""
    if alpha <= 0.02:
        return
    a = int(255 * min(1, alpha))
    for dx, dy, length, width in ((1, 0, size, 2), (0, 1, size * 1.15, 2)):
        for k in range(1, int(length)):
            t = 1 - k / length
            v = int(a * t * t)
            for s in (-1, 1):
                px, py = x + s * dx * k, y + s * dy * k
                draw.ellipse((px - width / 2, py - width / 2, px + width / 2, py + width / 2),
                             fill=(255, 255, 255, v))
    r = max(2, size * 0.12)
    draw.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, a))


def build(frames):
    plate = _vibrant(_plate(frames))
    n = len(frames)
    anchors = _anchors(plate)
    rng = random.Random(3)
    params = [(rng.uniform(0, 1), rng.choice((1, 1, 2)), rng.uniform(20, 34)) for _ in anchors]
    out = []
    for i in range(n):
        layer = Image.new("RGBA", plate.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        for (x, y), (phase, rate, size) in zip(anchors, params):
            wave = math.sin(2 * math.pi * (i / n * rate + phase))
            alpha = max(0.0, wave) ** 2.2
            _glint(d, x, y, size * (0.5 + 0.5 * alpha), alpha)
        glow = layer.filter(ImageFilter.GaussianBlur(3))
        frame = plate.convert("RGBA")
        frame.alpha_composite(glow)
        frame.alpha_composite(layer)
        out.append(frame.convert("RGB"))
    return out
