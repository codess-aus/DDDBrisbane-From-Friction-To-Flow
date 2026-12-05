"""Build the web images for the companion site from talk assets in docs/assets.

Run from the repository root:  python scripts/build_images.py
Needs Pillow (pip install pillow). The output in docs/img is committed, so the
GitHub Pages build never has to run this script.

What it makes:
  slide-NN.webp / slide-NN-800.webp   full slides (text included) for Replay mode
  art-NN.webp   / art-NN-640.webp     text-free art crops for the scroll story
  loop-NN.webp  / loop-NN-640.webp    animated loops made from the GIFs
  loop-NN-still.webp                  first frame, used for reduced motion
  og.jpg                              1200x630 social preview card
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "img"
ASSETS = ROOT / "docs" / "assets"

# Most slides keep their text in a dark panel on the left 47.3% of the frame,
# so the art crop starts just past that edge (a little margin hides the seam).
PANEL_EDGE = 0.478
# Slides 8 and 17 put their text in a band across the bottom instead.
BOTTOM_BAND = {8: 0.536, 17: 0.544}
# Some GIFs have an empty dark area on the left; trim it so the loop is all art.
GIF_TRIM = {1: 0.30, 2: 0.30, 6: 0.22, 10: 0.30, 11: 0.30, 12: 0.30,
            15: 0.30, 18: 0.0, 4: 0.30}


def save_webp(img, path, width, quality):
    """Resize to `width` (never upscale) and save as WebP."""
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(path, "WEBP", quality=quality, method=6)
    return img.size


def build_slides():
    for png in sorted(ASSETS.glob("*.png"), key=lambda p: int(p.name.split("-")[0])):
        n = int(png.name.split("-")[0])
        img = Image.open(png).convert("RGB")
        save_webp(img, OUT / f"slide-{n:02}.webp", 1600, 80)
        save_webp(img, OUT / f"slide-{n:02}-800.webp", 800, 74)
        if n > 18:
            # Feedback and sponsor slides only appear in Replay.
            continue

        # Text-free crop: drop the left text panel, or the bottom band.
        w, h = img.size
        if n in BOTTOM_BAND:
            art = img.crop((0, 0, w, round(h * BOTTOM_BAND[n])))
        else:
            art = img.crop((round(w * PANEL_EDGE), 0, w, h))
        size = save_webp(art, OUT / f"art-{n:02}.webp", 1600, 82)
        save_webp(art, OUT / f"art-{n:02}-640.webp", 640, 76)
        print(f"slide {n:02}: art {size[0]}x{size[1]}")

        if n == 1:
            # Social card: fill 1200x630 from the cover slide.
            card = img.resize((1200, round(h * 1200 / w)), Image.LANCZOS)
            top = (card.height - 630) // 2
            card.crop((0, top, 1200, top + 630)).save(OUT / "og.jpg", quality=86)


def build_loops():
    for gif in sorted(ASSETS.glob("*.gif")):
        n = int(gif.name.split(" ")[1])
        src = Image.open(gif)
        frames, durations = [], []
        for i in range(src.n_frames):
            src.seek(i)
            frames.append(src.convert("RGB"))
            durations.append(src.info.get("duration", 120))
        if n == 1:
            # Title page: lift colour and swap the soft dust for sharp glints.
            import hero_sparkle
            frames = hero_sparkle.build(frames)
        left = round(frames[0].width * GIF_TRIM[n])
        frames = [f.crop((left, 0, f.width, f.height)) for f in frames]

        def save_loop(path, width, quality):
            seq = frames
            if frames[0].width > width:
                h = round(frames[0].height * width / frames[0].width)
                seq = [f.resize((width, h), Image.LANCZOS) for f in frames]
            seq[0].save(path, "WEBP", save_all=True, append_images=seq[1:],
                        duration=durations, loop=0, quality=quality, method=6)
            return seq[0].size

        size = save_loop(OUT / f"loop-{n:02}.webp", 1280, 58)
        save_loop(OUT / f"loop-{n:02}-640.webp", 640, 52)
        frames[0].save(OUT / f"loop-{n:02}-still.webp", "WEBP", quality=76, method=6)
        print(f"loop {n:02}: {size[0]}x{size[1]}, {len(frames)} frames")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    build_slides()
    build_loops()
