"""Generate Skitcho app icons and brand assets from build/logo.png with Pillow."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BUILD = ROOT / "build"
DOCS = ROOT / "docs"
RENDERER_ASSETS = ROOT / "src" / "renderer" / "src" / "assets"

SOURCE = BUILD / "logo.png"


def square(image: Image.Image, size: int) -> Image.Image:
    return image.resize((size, size), Image.LANCZOS)


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Missing source logo: {SOURCE}")

    image = Image.open(SOURCE).convert("RGBA")
    BUILD.mkdir(exist_ok=True)
    DOCS.mkdir(exist_ok=True)
    RENDERER_ASSETS.mkdir(parents=True, exist_ok=True)

    icon = square(image, 1024)
    icon.save(BUILD / "icon.png", optimize=True)
    icon.save(
        BUILD / "icon.ico",
        sizes=[
            (16, 16),
            (24, 24),
            (32, 32),
            (48, 48),
            (64, 64),
            (128, 128),
            (256, 256),
        ],
    )

    square(image, 512).save(DOCS / "logo.png", optimize=True)
    square(image, 256).save(RENDERER_ASSETS / "logo.png", optimize=True)
    print(
        "Wrote build/icon.png, build/icon.ico, docs/logo.png and "
        "src/renderer/src/assets/logo.png"
    )


if __name__ == "__main__":
    main()
