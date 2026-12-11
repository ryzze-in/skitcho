"""Generate the Skitcho app icon (PNG + Windows ICO) with Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
BUILD.mkdir(exist_ok=True)

SIZE = 2048
img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(img)

margin = int(SIZE * 0.06)
radius = int(SIZE * 0.255)
mask = Image.new("L", (SIZE, SIZE), 0)
ImageDraw.Draw(mask).rounded_rectangle(
    (margin, margin, SIZE - margin, SIZE - margin), radius=radius, fill=255
)

grad = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
gd = ImageDraw.Draw(grad)
for y in range(SIZE):
    t = y / SIZE
    gd.line(
        (0, y, SIZE, y),
        fill=(
            int(160 + (36 - 160) * t),
            int(255 + (203 - 255) * t),
            int(226 + (158 - 226) * t),
            255,
        ),
    )
img.paste(grad, (0, 0), mask)
draw = ImageDraw.Draw(img)

ink = (7, 19, 15, 255)
width = int(SIZE * 0.040)

# Thread loop: an open, rounded C that sweeps around the needle.
bbox = (int(SIZE * 0.22), int(SIZE * 0.28), int(SIZE * 0.66), int(SIZE * 0.74))
draw.arc(bbox, start=35, end=320, fill=ink, width=width)
# Rounded end caps.
import math

cx = (bbox[0] + bbox[2]) / 2
cy = (bbox[1] + bbox[3]) / 2
rx = (bbox[2] - bbox[0]) / 2
ry = (bbox[3] - bbox[1]) / 2
for angle in (35, 320):
    x = cx + rx * math.cos(math.radians(angle))
    y = cy + ry * math.sin(math.radians(angle))
    r = width / 2
    draw.ellipse((x - r, y - r, x + r, y + r), fill=ink)

# Needle crossing the loop.
needle_top = (int(SIZE * 0.70), int(SIZE * 0.22))
needle_tip = (int(SIZE * 0.50), int(SIZE * 0.78))
draw.line((needle_top, needle_tip), fill=ink, width=int(SIZE * 0.028))
tip_r = int(SIZE * 0.011)
draw.ellipse(
    (needle_tip[0] - tip_r, needle_tip[1] - tip_r, needle_tip[0] + tip_r, needle_tip[1] + tip_r),
    fill=ink,
)
eye_r = int(SIZE * 0.019)
eye = (int(SIZE * 0.663), int(SIZE * 0.305))
draw.ellipse((eye[0] - eye_r, eye[1] - eye_r, eye[0] + eye_r, eye[1] + eye_r), fill=(124, 240, 198, 255))

# Three stitch dots flying off the needle.
for i, (dx, dy) in enumerate([(0.055, -0.02), (0.095, -0.005), (0.125, 0.02)]):
    x = int(SIZE * (0.745 + dx))
    y = int(SIZE * (0.20 + dy))
    r = int(SIZE * 0.0085)
    draw.ellipse((x - r, y - r, x + r, y + r), fill=ink)

icon = img.resize((1024, 1024), Image.LANCZOS)
icon.save(BUILD / "icon.png")
icon.save(
    BUILD / "icon.ico",
    sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)
print(f"Wrote {BUILD / 'icon.png'} and {BUILD / 'icon.ico'}")
