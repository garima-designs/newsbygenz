"""Extract 2x banner strip and clean white-sticker portrait WebPs for `/about`.

Pipeline for portrait stickers:
1. Removes corner red flash rays cleanly outside silhouettes.
2. Upscales 4x (Lanczos + subtle unsharp).
3. Runs `rembg` (`u2net`, alpha matting) combined with white-contour interior lock so
   dark clothes and cameras remain solid.
4. Clears a 2px border of alpha after `rembg`, keeps the primary foreground component,
   and pads the transparent canvas by 40px on all 4 sides BEFORE dilating.
5. Dilates (~8px at 4x), smooths via Gaussian blur + smooth threshold, composites soft
   drop shadow, crops to alpha bbox with 8px padding, and verifies alpha==0 on all 4 edges.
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

BANNER_DARK_CANDIDATES = [
    ROOT / "docs" / "design-reference" / "about-banner.png",
    Path(
        "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796200978289_9c55ef63.jpg"
    ),
]

BANNER_LIGHT_CANDIDATES = [
    ROOT / "docs" / "design-reference" / "about-light-banner.png",
    Path(
        "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796580750293_aa7e4319.jpg"
    ),
]

VALUES_LIGHT_CANDIDATES = [
    ROOT / "docs" / "design-reference" / "about-light-values.png",
    Path(
        "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796580811142_d643a983.jpg"
    ),
]

INFOGRAPHIC_CANDIDATES = [
    ROOT / "docs" / "design-reference" / "about-infographic.png",
    ROOT / "docs" / "design-reference" / "about-dark-infographic.png",
    Path(
        "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796580826481_61976236.jpg"
    ),
    Path(
        "C:/Users/amand/.gemini/antigravity/brain/7ee3275c-5be2-4517-8ee3-58c012d4a67d/.user_uploaded/media_1796200971740_ba486d4a.jpg"
    ),
]


def resolve_first(candidates: list[Path]) -> Path:
    for path in candidates:
        if path.exists():
            return path
    raise FileNotFoundError(f"No reference image found in: {candidates}")


def has_clean_transparency(path: Path) -> bool:
    if not path.exists():
        return False
    with Image.open(path) as img:
        if "A" not in img.getbands():
            return False
        alpha = np.array(img.getchannel("A"))
        edges_zero = (
            alpha[0, :].max() == 0
            and alpha[-1, :].max() == 0
            and alpha[:, 0].max() == 0
            and alpha[:, -1].max() == 0
        )
        return bool(edges_zero and np.any(alpha > 200))


def extract_dark_banner_strip(banner_path: Path, force: bool) -> None:
    out_path = OUTPUT_DIR / "banner-strip-dark.webp"
    if out_path.exists() and not force:
        print(f"Skipping existing {out_path.name}")
        return

    with Image.open(banner_path) as src:
        rgb = src.convert("RGB")
        up = rgb.resize((rgb.width * 2, rgb.height * 2), Image.Resampling.LANCZOS)
        up = up.filter(ImageFilter.UnsharpMask(radius=1.0, percent=70, threshold=3))

        arr = np.array(up)
        h, _w, _ = arr.shape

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
        strip_img.save(out_path, format="WEBP", quality=82)
        size_kb = out_path.stat().st_size / 1024
        print(f"Saved {out_path.name}: {strip_img.width}x{strip_img.height} ({size_kb:.1f} KB)")


def extract_light_banner_strip(banner_path: Path, force: bool) -> None:
    out_path = OUTPUT_DIR / "banner-strip-light.webp"
    if has_clean_transparency(out_path) and not force:
        print(f"Using existing clean transparent {out_path.name}")
        return

    with Image.open(banner_path) as src:
        rgb_src = src.convert("RGB")
        up = rgb_src.resize((rgb_src.width * 2, rgb_src.height * 2), Image.Resampling.LANCZOS)
        up = up.filter(ImageFilter.UnsharpMask(radius=1.0, percent=70, threshold=3))

        strip_top = round(up.height * 0.523)
        strip = up.crop((0, strip_top, up.width, up.height))
        rgb = np.array(strip)
        h, w, _ = rgb.shape

        sess = new_session("isnet-general-use")
        rem_rgba = np.array(remove(strip, session=sess, alpha_matting=False).convert("RGBA"))
        rem_a = rem_rgba[:, :, 3].copy()

        r, g, b = (
            rgb[:, :, 0].astype(np.int16),
            rgb[:, :, 1].astype(np.int16),
            rgb[:, :, 2].astype(np.int16),
        )
        maxc = np.maximum(np.maximum(r, g), b)
        minc = np.minimum(np.minimum(r, g), b)

        is_pale_blue_wave = (minc >= 175) & (b >= r + 5) & ((maxc - minc) <= 65)
        xs = np.arange(w)[None, :]
        suppress_wave = (
            is_pale_blue_wave & (xs > int(w * 0.23)) & (xs < int(w * 0.68)) & (rem_a < 235)
        )

        core_obj = ((rem_a > 120) & (~suppress_wave)).astype(np.uint8)

        # Bridge megaphone tail+grip to bell rim so the enclosed bright-white plastic cone stays solid.
        mega_roi = core_obj.copy()
        mega_roi[:, 490:] = 0
        num_m, lbl_m, st_m, _ = cv2.connectedComponentsWithStats(mega_roi)
        comps = sorted(
            [
                (st_m[i, cv2.CC_STAT_AREA], i, st_m[i, cv2.CC_STAT_LEFT])
                for i in range(1, num_m)
                if st_m[i, cv2.CC_STAT_AREA] > 800
            ],
            reverse=True,
        )
        if len(comps) >= 2:
            pair = sorted(comps[:2], key=lambda t: t[2])
            tail_ys, tail_xs = np.where(lbl_m == pair[0][1])
            bell_ys, bell_xs = np.where(lbl_m == pair[1][1])
            b_top_idx = int(np.argmin(bell_ys))
            upper_tail = tail_ys < np.percentile(tail_ys, 35)
            p1_top = (int(tail_xs[upper_tail].max() - 10), int(tail_ys[upper_tail].min() + 4))
            p2_top = (int(bell_xs[b_top_idx]), int(bell_ys[b_top_idx] + 4))
            red_in_tail = np.where((lbl_m == pair[0][1]) & (r > 140) & (b < 110))
            if len(red_in_tail[0]) > 0:
                p1_top = (
                    int(np.percentile(red_in_tail[1], 92)),
                    int(np.percentile(red_in_tail[0], 5)) + 2,
                )
                p1_bot = (
                    int(np.percentile(red_in_tail[1], 95)),
                    int(np.percentile(red_in_tail[0], 96)) - 2,
                )
            else:
                p1_bot = (int(np.percentile(tail_xs, 85)), int(np.percentile(tail_ys, 65)))
            lower_bell = bell_ys > np.percentile(bell_ys, 82)
            p2_bot = (
                int(np.percentile(bell_xs[lower_bell], 35)),
                int(bell_ys[lower_bell].max() - 4),
            )
            cv2.line(core_obj, p1_top, p2_top, 1, thickness=4)
            cv2.line(core_obj, p1_bot, p2_bot, 1, thickness=4)

        closed = cv2.morphologyEx(core_obj, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
        flood = closed.copy()
        mask = np.zeros((h + 2, w + 2), dtype=np.uint8)
        for sx in range(0, w, 16):
            if flood[0, sx] == 0:
                cv2.floodFill(flood, mask, (sx, 0), 2)
            if flood[h - 1, sx] == 0:
                cv2.floodFill(flood, mask, (sx, h - 1), 2)
        for sy in range(0, h, 16):
            if flood[sy, 0] == 0:
                cv2.floodFill(flood, mask, (0, sy), 2)
            if flood[sy, w - 1] == 0:
                cv2.floodFill(flood, mask, (w - 1, sy), 2)

        solid_interior = (flood != 2).astype(np.uint8) * 255
        alpha = np.where(suppress_wave, 0, rem_a).astype(np.uint8)
        alpha = np.maximum(alpha, solid_interior)

        # Preserve crisp red flash rays on top-left
        is_red = (r > 155) & (b < 95) & (g < 95)
        ray_box = np.zeros_like(alpha)
        ray_box[: int(h * 0.56), : int(w * 0.28)] = (
            is_red[: int(h * 0.56), : int(w * 0.28)] * 255
        ).astype(np.uint8)
        ray_box = cv2.dilate(ray_box, np.ones((3, 3), np.uint8))
        alpha = np.maximum(alpha, ray_box)

        num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(
            (alpha > 40).astype(np.uint8)
        )
        clean_a = np.zeros_like(alpha)
        for i in range(1, num_labels):
            area = stats[i, cv2.CC_STAT_AREA]
            x, y = stats[i, cv2.CC_STAT_LEFT], stats[i, cv2.CC_STAT_TOP]
            if area >= 300 or (x < int(w * 0.28) and y < int(h * 0.56) and area >= 60):
                mask_i = labels == i
                clean_a[mask_i] = alpha[mask_i]

        clean_a = cv2.GaussianBlur(clean_a, (3, 3), 0)
        fg = np.zeros((h, w, 4), dtype=np.uint8)
        fg[:, :, :3] = rgb
        fg[:, :, 3] = clean_a

        shadow_src = cv2.dilate((clean_a > 128).astype(np.uint8) * 255, np.ones((5, 9), np.uint8))
        shadow_shifted = np.zeros_like(shadow_src)
        shadow_shifted[6:, :] = shadow_src[:-6, :]
        shadow_blur = cv2.GaussianBlur(shadow_shifted.astype(np.float32), (31, 15), 0)
        y_fade = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None] ** 2.2
        shadow_alpha = np.clip(shadow_blur * 0.28 * y_fade, 0, 75).astype(np.uint8)
        shadow_layer = np.zeros((h, w, 4), dtype=np.uint8)
        shadow_layer[:, :, :3] = [8, 18, 42]
        shadow_layer[:, :, 3] = shadow_alpha

        strip_img = Image.alpha_composite(
            Image.fromarray(shadow_layer, "RGBA"), Image.fromarray(fg, "RGBA")
        )

        quality = 82
        strip_img.save(out_path, format="WEBP", quality=quality)
        while out_path.stat().st_size > 120 * 1024 and quality > 55:
            quality -= 5
            strip_img.save(out_path, format="WEBP", quality=quality)

        size_kb = out_path.stat().st_size / 1024
        print(
            f"Saved {out_path.name}: {strip_img.width}x{strip_img.height} ({size_kb:.1f} KB, q={quality})"
        )


def extract_values_megaphone(values_path: Path, session, force: bool) -> None:
    out_path = OUTPUT_DIR / "values-megaphone.webp"
    if has_clean_transparency(out_path) and not force:
        print(f"Using existing clean transparent {out_path.name}")
        return

    with Image.open(values_path) as src:
        # Left card halftone megaphone + hand (x=38..252, y=112..394 on 1024x436)
        crop = src.crop((38, 112, 252, 394)).convert("RGB")
        arr = np.array(crop)
        h0, w0, _ = arr.shape
        bg_sample = arr[4, 4].copy()

        # Paint over "Our Values" white letters & red bar occupying lower right of this crop
        arr[round(h0 * 0.48) :, round(w0 * 0.56) :] = bg_sample
        cleaned = Image.fromarray(arr, mode="RGB")

        scale = 3
        up = cleaned.resize(
            (cleaned.width * scale, cleaned.height * scale), Image.Resampling.LANCZOS
        )
        up_rgb = np.array(up)
        uh, uw, _ = up_rgb.shape

        # Remove solid card blue background AND any stray red flash ray pixels via color mask + flood-fill
        r_c = up_rgb[:, :, 0].astype(np.int16)
        g_c = up_rgb[:, :, 1].astype(np.int16)
        b_c = up_rgb[:, :, 2].astype(np.int16)
        is_card_blue = (b_c > 105) & (b_c > r_c + 40)
        is_red_flash = (r_c > 140) & (b_c < 95)
        is_bg = is_card_blue | is_red_flash

        flood_work = (~is_bg).astype(np.uint8)
        flood_work[uh - 1, :] = 1
        mask = np.zeros((uh + 2, uw + 2), dtype=np.uint8)
        for sx, sy in [(2, 2), (uw - 3, 2), (2, uh // 3), (uw - 3, uh // 2)]:
            if flood_work[sy, sx] == 0:
                cv2.floodFill(flood_work, mask, (sx, sy), 2)

        rembg_alpha = np.array(
            remove(up, session=session, alpha_matting=False).convert("RGBA")
        )[:, :, 3]
        fg_alpha = np.where((flood_work != 2) & (~is_bg | (rembg_alpha > 205)), 255, 0).astype(
            np.uint8
        )
        fg_alpha[:2, :] = 0
        fg_alpha[-2:, :] = 0
        fg_alpha[:, :2] = 0
        fg_alpha[:, -2:] = 0

        num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(
            (fg_alpha > 40).astype(np.uint8)
        )
        if num_labels > 1:
            largest_id = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
            fg_alpha = np.where(labels == largest_id, fg_alpha, 0).astype(np.uint8)

        # Light 3px erode strips blue anti-aliased fringe cleanly before smooth white sticker outline
        fg_alpha = cv2.erode(
            fg_alpha, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)), iterations=1
        )
        fg_alpha = cv2.GaussianBlur(fg_alpha, (3, 3), 0)

        pad = 36
        ph, pw = uh + pad * 2, uw + pad * 2
        padded_fg = np.zeros((ph, pw, 4), dtype=np.uint8)
        padded_fg[pad : pad + uh, pad : pad + uw, :3] = up_rgb
        padded_fg[pad : pad + uh, pad : pad + uw, 3] = fg_alpha

        dilated = cv2.dilate(
            (padded_fg[:, :, 3] > 95).astype(np.uint8) * 255,
            cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)),
        )
        blurred = cv2.GaussianBlur(dilated, (7, 7), 1.6)
        sticker_alpha = np.clip((blurred.astype(np.float32) - 96.0) * (255.0 / 48.0), 0, 255).astype(
            np.uint8
        )

        canvas = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
        sticker_layer = Image.new("RGBA", (pw, ph), (255, 255, 255, 255))
        sticker_layer.putalpha(Image.fromarray(sticker_alpha, mode="L"))
        canvas = Image.alpha_composite(canvas, sticker_layer)
        canvas = Image.alpha_composite(canvas, Image.fromarray(padded_fg, mode="RGBA"))

        full_a = np.array(canvas)[:, :, 3]
        ys, xs = np.where(full_a > 0)
        canvas = canvas.crop(
            (max(0, int(xs.min()) - 12), max(0, int(ys.min()) - 12), min(pw, int(xs.max()) + 13), min(ph, int(ys.max()) + 13))
        )
        ratio = 420 / max(1, canvas.height)
        resized = canvas.resize((max(1, round(canvas.width * ratio)), 420), Image.Resampling.LANCZOS)
        out_canvas = Image.new("RGBA", (resized.width + 16, resized.height + 16), (0, 0, 0, 0))
        out_canvas.paste(resized, (8, 8), resized)

        edge_check = np.array(out_canvas)[:, :, 3]
        edge_max = (
            int(edge_check[0, :].max()),
            int(edge_check[-1, :].max()),
            int(edge_check[:, 0].max()),
            int(edge_check[:, -1].max()),
        )
        assert edge_max == (0, 0, 0, 0), f"values-megaphone non-zero edge alpha: {edge_max}"
        out_canvas.save(out_path, format="WEBP", quality=88, alpha_quality=100)
        print(
            f"Saved {out_path.name}: {out_canvas.width}x{out_canvas.height} | edgeAlphaMax(T,B,L,R)={edge_max}"
        )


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

    if has_clean_transparency(out_path) and not force:
        print(f"Using existing clean transparent {out_name}")
        return before_preview, Image.open(out_path).convert("RGBA")

    arr = np.array(crop)
    h0, w0, _ = arr.shape
    bg_sample = arr[2, 2].copy()
    for nx, ny, nw, nh in erase_norm_rects:
        x0, y0 = round(nx * w0), round(ny * h0)
        x1, y1 = min(w0, round((nx + nw) * w0)), min(h0, round((ny + nh) * h0))
        arr[y0:y1, x0:x1] = bg_sample
    cleaned_crop = Image.fromarray(arr, mode="RGB")

    # 4x Lanczos upscale + subtle unsharp
    scale = 4
    up = cleaned_crop.resize(
        (cleaned_crop.width * scale, cleaned_crop.height * scale),
        Image.Resampling.LANCZOS,
    )
    up = up.filter(ImageFilter.UnsharpMask(radius=1.0, percent=75, threshold=2))
    up_rgb = np.array(up)
    uh, uw, _ = up_rgb.shape

    # rembg u2net alpha matting pass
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

    # Sealed white-contour interior lock (preserves dark sweater & black camera/mic)
    r_c = up_rgb[:, :, 0].astype(np.int16)
    g_c = up_rgb[:, :, 1].astype(np.int16)
    b_c = up_rgb[:, :, 2].astype(np.int16)
    is_navy = (np.maximum(np.maximum(r_c, g_c), b_c) < 130) & (b_c >= r_c + 15)
    is_white_ring = (r_c > 142) & (g_c > 148) & (b_c > 154) & (np.abs(r_c - b_c) < 32)
    sealed_ring = cv2.dilate(
        is_white_ring.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    )
    barrier = ((sealed_ring > 0) | (~is_navy)).astype(np.uint8)
    flood_work = barrier.copy()
    flood_work[uh - 1, :] = 1
    mask = np.zeros((uh + 2, uw + 2), dtype=np.uint8)

    seed_points = [(2, 2), (uw - 3, 2), (2, uh // 2), (uw - 3, uh // 2)]
    for px, py in pocket_seeds_norm:
        seed_points.append((round(px * uw), round(py * uh)))
    for sx, sy in seed_points:
        if 0 <= sx < uw and 0 <= sy < uh and flood_work[sy, sx] == 0:
            cv2.floodFill(flood_work, mask, (sx, sy), 2)

    interior_mask = (flood_work != 2).astype(np.uint8) * 255
    interior_mask[is_white_ring & (rembg_alpha < 180)] = 0

    fg_alpha = cv2.bitwise_or(rembg_alpha, interior_mask)
    fg_alpha[flood_work == 2] = 0

    # Clear 2px border around alpha before component filtering & padding
    fg_alpha[:2, :] = 0
    fg_alpha[-2:, :] = 0
    fg_alpha[:, :2] = 0
    fg_alpha[:, -2:] = 0

    # Keep only the largest connected foreground component (drops disconnected border specks)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(
        (fg_alpha > 40).astype(np.uint8)
    )
    if num_labels > 1:
        areas = stats[1:, cv2.CC_STAT_AREA]
        largest_id = 1 + int(np.argmax(areas))
        largest_mask = (labels == largest_id).astype(np.uint8) * 255
        fg_alpha = cv2.bitwise_and(fg_alpha, largest_mask)

    # Trim thin anti-aliased edge halo inside foreground before sticker outline
    fg_alpha = cv2.erode(fg_alpha, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)), iterations=1)
    fg_alpha = cv2.GaussianBlur(fg_alpha, (3, 3), 0)

    # Pad transparent canvas by 40px on ALL 4 sides BEFORE dilating
    pad = 40
    ph, pw = uh + pad * 2, uw + pad * 2
    padded_fg = np.zeros((ph, pw, 4), dtype=np.uint8)
    padded_fg[pad : pad + uh, pad : pad + uw, :3] = up_rgb
    padded_fg[pad : pad + uh, pad : pad + uw, 3] = fg_alpha

    # Dilate alpha ~8px at 4x + smooth with Gaussian + crisp threshold ramp
    fg_binary = (padded_fg[:, :, 3] > 95).astype(np.uint8) * 255
    dilate_k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
    dilated = cv2.dilate(fg_binary, dilate_k, iterations=1)
    blurred = cv2.GaussianBlur(dilated, (9, 9), 2.0)
    # Smooth anti-aliased crisp threshold around midpoint 118
    sticker_alpha = np.clip((blurred.astype(np.float32) - 96.0) * (255.0 / 48.0), 0, 255).astype(
        np.uint8
    )

    # Faint drop shadow strictly inside 40px padding
    shadow_shifted = np.roll(sticker_alpha, shift=(5, 7), axis=(0, 1))
    shadow_shifted[:5, :] = 0
    shadow_shifted[:, :7] = 0
    shadow_alpha = (cv2.GaussianBlur(shadow_shifted, (13, 13), 3.5) * 0.30).astype(np.uint8)

    canvas = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    shadow_layer = Image.new("RGBA", (pw, ph), (4, 9, 24, 255))
    shadow_layer.putalpha(Image.fromarray(shadow_alpha, mode="L"))
    canvas = Image.alpha_composite(canvas, shadow_layer)

    sticker_layer = Image.new("RGBA", (pw, ph), (255, 255, 255, 255))
    sticker_layer.putalpha(Image.fromarray(sticker_alpha, mode="L"))
    canvas = Image.alpha_composite(canvas, sticker_layer)

    fg_layer = Image.fromarray(padded_fg, mode="RGBA")
    canvas = Image.alpha_composite(canvas, fg_layer)

    # Crop to non-zero alpha bounding box + 8px padding (at 4x, then scaled cleanly preserving >=2px margin)
    full_alpha = np.array(canvas)[:, :, 3]
    ys, xs = np.where(full_alpha > 0)
    pad_out = 16  # 16px at 4x -> ~4..8px clean transparent padding after downscale
    x0 = max(0, int(xs.min()) - pad_out)
    y0 = max(0, int(ys.min()) - pad_out)
    x1 = min(pw, int(xs.max()) + 1 + pad_out)
    y1 = min(ph, int(ys.max()) + 1 + pad_out)
    canvas = canvas.crop((x0, y0, x1, y1))

    ratio = target_height / max(1, canvas.height)
    final_w = max(1, round(canvas.width * ratio))
    final_img = canvas.resize((final_w, target_height), Image.Resampling.LANCZOS)

    # Add 8px transparent canvas pad at target scale & guarantee 0 alpha on all 4 edges
    out_canvas = Image.new("RGBA", (final_img.width + 16, final_img.height + 16), (0, 0, 0, 0))
    out_canvas.paste(final_img, (8, 8), final_img)

    check_alpha = np.array(out_canvas)[:, :, 3]
    edge_max = (
        int(check_alpha[0, :].max()),
        int(check_alpha[-1, :].max()),
        int(check_alpha[:, 0].max()),
        int(check_alpha[:, -1].max()),
    )
    assert edge_max == (0, 0, 0, 0), f"{out_name} non-zero edge alpha: {edge_max}"

    out_canvas.save(out_path, format="WEBP", quality=90, alpha_quality=100)
    print(
        f"Saved {out_name}: {out_canvas.width}x{out_canvas.height} | edgeAlphaMax(T,B,L,R)={edge_max}"
    )
    return before_preview, out_canvas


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
        "--force", action="store_true", help="Regenerate even if clean transparent files exist"
    )
    args = parser.parse_args()

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    light_banner_path = resolve_first(BANNER_LIGHT_CANDIDATES)
    values_light_path = resolve_first(VALUES_LIGHT_CANDIDATES)
    info_path = resolve_first(INFOGRAPHIC_CANDIDATES)

    extract_light_banner_strip(light_banner_path, force=args.force)

    session = new_session("u2net")
    extract_values_megaphone(values_light_path, session, force=args.force)
    pairs: list[tuple[str, Image.Image, Image.Image]] = []

    with Image.open(info_path) as info_img:
        specs = [
            (
                "people-group.webp",
                (292, 92, 668, 325),
                [(0.76, 0.0, 0.24, 0.28)],
                [(0.31, 0.48), (0.32, 0.52), (0.47, 0.45), (0.50, 0.50), (0.97, 0.90)],
                444,
            ),
            (
                "person-mic.webp",
                (24, 372, 152, 548),
                [(0.84, 0.0, 0.16, 0.17)],
                [],
                424,
            ),
            (
                "person-pen.webp",
                (356, 372, 494, 548),
                [(0.75, 0.0, 0.25, 0.19)],
                [],
                424,
            ),
            (
                "person-camera.webp",
                (24, 586, 198, 730),
                [(0.72, 0.0, 0.28, 0.30)],
                [(0.59, 0.72), (0.62, 0.85), (0.90, 0.78), (0.91, 0.90)],
                404,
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
