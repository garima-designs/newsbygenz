"""Extract 2x banner strip and crisp high-resolution white-sticker portrait WebPs
for `/about` from reference artwork (`about-banner.png` & `about-infographic.png`).

Pipeline for people portraits:
1. Strips top-right red flash rays carefully outside each portrait silhouette.
2. Upscales 4x (Lanczos + subtle unsharp).
3. Runs `rembg` (`u2net`, alpha matting) for natural hair edges AND locks every dark/black
   subject region enclosed inside the reference's bright white sticker ring (black sweater,
   black DSLR camera lens) via exterior navy flood-fill + explicit enclosed-pocket masks so
   `u2net` never drops dark clothes or cameras.
4. Dilates alpha ~8px at 4x with an elliptical kernel, smooths via Gaussian blur, composites
   crisp white sticker rim + faint drop shadow, and saves transparent WebPs (`people-group.webp`,
   `person-mic.webp`, `person-pen.webp`, `person-camera.webp`) + `scripts/.tmp/before_after.png`.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = ROOT / "public" / "about"
TMP_DIR = ROOT / "scripts" / ".tmp"

BANNER_CANDIDATES = [
    ROOT / "docs" / "design-reference" / "about-banner.png",
    Path(
        "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796200978289_9c55ef63.jpg"
    ),
]

INFOGRAPHIC_CANDIDATES = [
    ROOT / "docs" / "design-reference" / "about-infographic.png",
    Path(
        "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796200971740_ba486d4a.jpg"
    ),
]


def resolve_first(candidates: list[Path]) -> Path:
    for path in candidates:
        if path.exists():
            return path
    raise FileNotFoundError(f"No reference image found in: {candidates}")


def has_transparency(path: Path) -> bool:
    if not path.exists():
        return False
    with Image.open(path) as img:
        if "A" not in img.getbands():
            return False
        alpha = np.array(img.getchannel("A"))
        return bool(np.any(alpha < 250) and np.any(alpha > 10))


def extract_banner_strip(banner_path: Path, force: bool) -> None:
    out_path = OUTPUT_DIR / "banner-strip.webp"
    if out_path.exists() and not force:
        print(f"Skipping existing {out_path.name}")
        return

    with Image.open(banner_path) as src:
        rgb = src.convert("RGB")
        up = rgb.resize((rgb.width * 2, rgb.height * 2), Image.Resampling.LANCZOS)
        up = up.filter(ImageFilter.UnsharpMask(radius=1.0, percent=70, threshold=3))

        arr = np.array(up)
        h, w, _ = arr.shape

        strip_top = round(h * 0.326)
        strip = arr[strip_top:, :, :].copy()
        sh, sw, _ = strip.shape

        x_min = round(sw * 0.24)
        x_max = round(sw * 0.76)
        y_end = round(sh * 0.31)
        below_y = min(sh - 1, y_end + 8)

        for y in range(y_end + 1):
            ty = y / max(1, y_end)
            left_col = strip[y, max(0, x_min - 8)].astype(np.float32)
            right_col = strip[y, min(sw - 1, x_max + 8)].astype(np.float32)
            xs = np.linspace(0.0, 1.0, x_max - x_min + 1, dtype=np.float32)[:, None]
            horiz = left_col[None, :] * (1.0 - xs) + right_col[None, :] * xs
            below = strip[below_y, x_min : x_max + 1].astype(np.float32)
            blended = horiz * (1.0 - ty * 0.6) + below * (ty * 0.6)
            strip[y, x_min : x_max + 1] = np.clip(blended, 0, 255).astype(np.uint8)

        strip_img = Image.fromarray(strip, mode="RGB")
        strip_img.save(out_path, format="WEBP", quality=85)
        print(f"Saved {out_path.name}: {strip_img.width}x{strip_img.height}")


def make_sticker_cutout(
    src_img: Image.Image,
    crop_box: tuple[int, int, int, int],
    out_name: str,
    erase_norm_rects: list[tuple[float, float, float, float]],
    pocket_seeds_norm: list[tuple[float, float]],
    session,
    target_height: int,
    force: bool,
) -> tuple[Image.Image, Image.Image]:
    out_path = OUTPUT_DIR / out_name
    crop = src_img.crop(crop_box).convert("RGB")
    before_preview = crop.copy()

    if out_path.exists() and has_transparency(out_path) and not force:
        print(f"Using existing transparent {out_name}")
        return before_preview, Image.open(out_path).convert("RGBA")

    # 1. Remove red flash strokes & card border lines strictly outside portrait using normalized boxes
    arr = np.array(crop)
    h0, w0, _ = arr.shape
    bg_sample = arr[2, 2].copy()
    for nx, ny, nw, nh in erase_norm_rects:
        x0, y0 = round(nx * w0), round(ny * h0)
        x1, y1 = min(w0, round((nx + nw) * w0)), min(h0, round((ny + nh) * h0))
        arr[y0:y1, x0:x1] = bg_sample
    cleaned_crop = Image.fromarray(arr, mode="RGB")

    # 2. 4x Lanczos upscale + subtle sharpening
    scale = 4
    up = cleaned_crop.resize(
        (cleaned_crop.width * scale, cleaned_crop.height * scale),
        Image.Resampling.LANCZOS,
    )
    up = up.filter(ImageFilter.UnsharpMask(radius=1.0, percent=75, threshold=2))
    up_rgb = np.array(up)
    uh, uw, _ = up_rgb.shape

    # 3a. rembg alpha matting pass (good for hair & overall person silhouette)
    rembg_rgba = np.array(
        remove(
            up,
            session=session,
            alpha_matting=True,
            alpha_matting_foreground_threshold=230,
            alpha_matting_background_threshold=20,
            alpha_matting_erode_size=5,
        ).convert("RGBA")
    )
    rembg_alpha = rembg_rgba[:, :, 3]

    # 3b. Bright white sticker-outline ring barrier + exterior navy flood-fill
    # Notice reference images already enclose black sweater/camera inside a bright white line.
    r_c = up_rgb[:, :, 0].astype(np.int16)
    g_c = up_rgb[:, :, 1].astype(np.int16)
    b_c = up_rgb[:, :, 2].astype(np.int16)

    # Pixels that look unmistakably like exterior navy background (`b - r >= 15`)
    is_navy = (np.maximum(np.maximum(r_c, g_c), b_c) < 130) & (b_c >= r_c + 15)
    is_white_ring = (
        (r_c > 142) & (g_c > 148) & (b_c > 154) & (np.abs(r_c - b_c) < 32)
    )

    # Seal tiny 1-2px compression gaps in the white outline ring before exterior flood-fill
    sealed_ring = cv2.dilate(
        is_white_ring.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    )
    barrier = ((sealed_ring > 0) | (~is_navy)).astype(np.uint8)
    # Bottom edge should NOT leak upward into dark pants/shirts inside the sticker
    flood_work = barrier.copy()
    flood_work[uh - 1, :] = 1
    mask = np.zeros((uh + 2, uw + 2), dtype=np.uint8)

    seed_points = [
        (2, 2),
        (uw - 3, 2),
        (2, uh // 2),
        (uw - 3, uh // 2),
    ]
    for px, py in pocket_seeds_norm:
        seed_points.append((round(px * uw), round(py * uh)))

    for sx, sy in seed_points:
        if 0 <= sx < uw and 0 <= sy < uh and flood_work[sy, sx] == 0:
            cv2.floodFill(flood_work, mask, (sx, sy), 2)

    interior_mask = (flood_work != 2).astype(np.uint8) * 255
    # Strip existing white sticker ring from the edge so we generate a uniform fresh sticker
    interior_mask[is_white_ring & (rembg_alpha < 180)] = 0

    # Clean union: keep rembg silhouette OR enclosed subject interior, excluding white exterior fringe
    combined_fg = cv2.bitwise_or(rembg_alpha, interior_mask)
    combined_fg[flood_work == 2] = 0

    # Keep only significant foreground components
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(
        (combined_fg > 32).astype(np.uint8)
    )
    clean_comp = np.zeros_like(combined_fg, dtype=np.uint8)
    min_area = int(combined_fg.size * 0.02)
    for label_id in range(1, num_labels):
        if stats[label_id, cv2.CC_STAT_AREA] >= min_area:
            clean_comp[labels == label_id] = 255
    combined_fg = cv2.bitwise_and(combined_fg, clean_comp)

    # Lightly erode + smooth foreground alpha so no navy halo clings around outer edges
    erode_k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    fg_alpha = cv2.erode(combined_fg, erode_k, iterations=1)
    fg_alpha = cv2.GaussianBlur(fg_alpha, (3, 3), 0)

    # 4. Crisp dilated white sticker border (~8px at 4x scale) + soft drop shadow
    pad = 26
    padded_fg = np.zeros((uh + pad * 2, uw + pad * 2, 4), dtype=np.uint8)
    padded_fg[pad : pad + uh, pad : pad + uw, :3] = up_rgb
    padded_fg[pad : pad + uh, pad : pad + uw, 3] = fg_alpha

    fg_a = padded_fg[:, :, 3]
    dilate_k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))  # ~9px radius at 4x
    sticker_mask = cv2.dilate((fg_a > 100).astype(np.uint8) * 255, dilate_k, iterations=1)
    sticker_mask = cv2.GaussianBlur(sticker_mask, (7, 7), 1.5)
    sticker_mask[pad + uh :, :] = 0

    shadow_alpha = np.roll(sticker_mask, shift=(4, 6), axis=(0, 1))
    shadow_alpha = (cv2.GaussianBlur(shadow_alpha, (15, 15), 4.0) * 0.36).astype(np.uint8)
    shadow_alpha[pad + uh + 4 :, :] = 0

    canvas = Image.new("RGBA", (uw + pad * 2, uh + pad * 2), (0, 0, 0, 0))
    shadow_layer = Image.new("RGBA", canvas.size, (4, 9, 24, 255))
    shadow_layer.putalpha(Image.fromarray(shadow_alpha, mode="L"))
    canvas = Image.alpha_composite(canvas, shadow_layer)

    sticker_layer = Image.new("RGBA", canvas.size, (255, 255, 255, 255))
    sticker_layer.putalpha(Image.fromarray(sticker_mask, mode="L"))
    canvas = Image.alpha_composite(canvas, sticker_layer)

    fg_layer = Image.fromarray(padded_fg, mode="RGBA")
    canvas = Image.alpha_composite(canvas, fg_layer)

    bbox = canvas.getbbox()
    if bbox:
        canvas = canvas.crop((bbox[0], bbox[1], bbox[2], min(canvas.height, pad + uh)))

    ratio = target_height / max(1, canvas.height)
    final_w = max(1, round(canvas.width * ratio))
    final_img = canvas.resize((final_w, target_height), Image.Resampling.LANCZOS)
    final_img.save(out_path, format="WEBP", quality=90, alpha_quality=100)
    print(f"Saved {out_name}: {final_img.width}x{final_img.height}")
    return before_preview, final_img


def write_comparison_sheet(pairs: list[tuple[str, Image.Image, Image.Image]]) -> None:
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    cell_w, cell_h = 340, 260
    sheet = Image.new("RGB", (cell_w * 2 + 48, cell_h * len(pairs) + 32), (10, 22, 50))

    for idx, (_name, before, after) in enumerate(pairs):
        y = 16 + idx * cell_h
        b = before.copy()
        b.thumbnail((cell_w - 16, cell_h - 16), Image.Resampling.LANCZOS)
        sheet.paste(b, (16, y + (cell_h - b.height) // 2))

        a = after.copy()
        a.thumbnail((cell_w - 16, cell_h - 16), Image.Resampling.LANCZOS)
        sheet.paste(a, (cell_w + 32, y + (cell_h - a.height) // 2), a)

    sheet.save(TMP_DIR / "before_after.png", format="PNG")
    print(f"Saved comparison sheet: {TMP_DIR / 'before_after.png'}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--force", action="store_true", help="Regenerate even if transparent files exist"
    )
    args = parser.parse_args()

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    banner_path = resolve_first(BANNER_CANDIDATES)
    info_path = resolve_first(INFOGRAPHIC_CANDIDATES)

    extract_banner_strip(banner_path, force=args.force)

    session = new_session("u2net")
    pairs: list[tuple[str, Image.Image, Image.Image]] = []

    with Image.open(info_path) as info_img:
        specs = [
            (
                "people-group.webp",
                (292, 92, 668, 325),
                [(0.76, 0.0, 0.24, 0.28)],
                [(0.31, 0.48), (0.32, 0.52), (0.47, 0.45), (0.50, 0.50)],
                460,
            ),
            (
                "person-mic.webp",
                (24, 372, 152, 548),
                [(0.84, 0.0, 0.16, 0.17)],
                [],
                440,
            ),
            (
                "person-pen.webp",
                (356, 372, 494, 548),
                [(0.75, 0.0, 0.25, 0.19)],
                [],
                440,
            ),
            (
                "person-camera.webp",
                (24, 586, 198, 730),
                [(0.72, 0.0, 0.28, 0.30)],
                [(0.59, 0.72), (0.62, 0.85), (0.94, 0.72), (0.94, 0.88)],
                420,
            ),
        ]

        for out_name, crop_box, erase_rects, pocket_seeds, target_h in specs:
            before, after = make_sticker_cutout(
                info_img,
                crop_box,
                out_name,
                erase_rects,
                pocket_seeds,
                session,
                target_h,
                force=args.force,
            )
            pairs.append((out_name, before, after))

    write_comparison_sheet(pairs)


if __name__ == "__main__":
    main()
