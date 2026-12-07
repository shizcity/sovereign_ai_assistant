from pathlib import Path
import struct

from PIL import Image, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "client" / "public" / "brand"
SOURCE = BRAND / "glow-sigil.png"


def fit_mark(size: int, padding: int) -> Image.Image:
    source = Image.open(SOURCE).convert("RGBA")
    alpha = source.getchannel("A")
    bbox = alpha.getbbox()
    if bbox:
        source = source.crop(bbox)
    inner = size - padding * 2
    source.thumbnail((inner, inner), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (7, 11, 20, 255))
    left = (size - source.width) // 2
    top = (size - source.height) // 2
    canvas.alpha_composite(source, (left, top))
    return canvas


def save_png(size: int, filename: str, padding: int) -> None:
    image = fit_mark(size, padding)
    image.save(BRAND / filename, "PNG", optimize=True)


BRAND.mkdir(parents=True, exist_ok=True)
save_png(180, "apple-touch-icon.png", 24)
save_png(512, "icon-512.png", 66)
save_png(32, "favicon-32.png", 4)
save_png(48, "favicon-48.png", 6)

favicon_32 = Image.open(BRAND / "favicon-32.png").convert("RGBA")
favicon_48 = Image.open(BRAND / "favicon-48.png").convert("RGBA")


def write_png_ico(path: Path, frames: list[tuple[int, bytes]]) -> None:
    """Write an ICO whose entries embed PNG frames at their native sizes."""
    header = struct.pack("<HHH", 0, 1, len(frames))
    directory = bytearray()
    offset = 6 + 16 * len(frames)
    for size, payload in frames:
        directory.extend(struct.pack(
            "<BBBBHHII",
            size if size < 256 else 0,
            size if size < 256 else 0,
            0,
            0,
            1,
            32,
            len(payload),
            offset,
        ))
        offset += len(payload)
    path.write_bytes(header + directory + b"".join(payload for _, payload in frames))


def png_bytes(image: Image.Image) -> bytes:
    from io import BytesIO

    buffer = BytesIO()
    image.save(buffer, "PNG", optimize=True)
    return buffer.getvalue()


write_png_ico(
    BRAND / "favicon.ico",
    [(32, png_bytes(favicon_32)), (48, png_bytes(favicon_48))],
)

print("Generated:")
for name in (
    "favicon.ico",
    "favicon-32.png",
    "favicon-48.png",
    "apple-touch-icon.png",
    "icon-512.png",
):
    path = BRAND / name
    print(f"- {name}: {path.stat().st_size} bytes")
