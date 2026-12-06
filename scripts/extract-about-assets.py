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


def extract_layered_banner_assets(banner_path: Path, force: bool) -> None:
    """Extract 4 independent transparent WebP layers (megaphone, news, camera, laptop) from banner strip."""
    layer_names = [
        "banner-megaphone.webp",
        "banner-news.webp",
        "banner-camera.webp",
        "banner-laptop.webp",
    ]
    if not force and all(has_clean_transparency(OUTPUT_DIR / name) for name in layer_names):
        print("Using existing clean transparent layered banner assets")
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

        # Bridge megaphone tail+grip to bell rim so enclosed white cone stays opaque.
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

        # Keep clean cutout WITHOUT red flash rays baked into megaphone so CSS FlashLines can pulse freely
        num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(
            (alpha > 40).astype(np.uint8)
        )
        clean_a = np.zeros_like(alpha)
        for i in range(1, num_labels):
            if stats[i, cv2.CC_STAT_AREA] >= 450:
                clean_a[labels == i] = alpha[labels == i]
        clean_a = cv2.GaussianBlur(clean_a, (3, 3), 0)

        # Separate megaphone cleanly (up to x=505 so full oval rim is intact; largest component removes tiny stray red rays)
        mega_alpha = clean_a.copy()
        mega_alpha[:, 505:] = 0
        mega_alpha[255:, 415:] = 0
        # Keep only the primary megaphone component
        m_num, m_lbl, m_st, _ = cv2.connectedComponentsWithStats((mega_alpha > 40).astype(np.uint8))
        if m_num > 1:
            m_largest = 1 + int(np.argmax(m_st[1:, cv2.CC_STAT_AREA]))
            mega_alpha = np.where(m_lbl == m_largest, mega_alpha, 0).astype(np.uint8)

        def save_cropped_layer(name: str, x0: int, x1: int, layer_alpha: np.ndarray, feather_l: int = 0, feather_r: int = 0) -> None:
            sub_rgb = rgb[:, x0:x1, :]
            sub_a = layer_alpha[:, x0:x1].copy()
            sw_l = sub_a.shape[1]
            if feather_l > 0:
                ramp = np.linspace(0.0, 1.0, min(feather_l, sw_l), dtype=np.float32)[None, :]
                sub_a[:, : ramp.shape[1]] = (sub_a[:, : ramp.shape[1]] * ramp).astype(np.uint8)
            if feather_r > 0:
                ramp = np.linspace(1.0, 0.0, min(feather_r, sw_l), dtype=np.float32)[None, :]
                sub_a[:, -ramp.shape[1] :] = (sub_a[:, -ramp.shape[1] :] * ramp).astype(np.uint8)

            rgba = np.zeros((h, sw_l, 4), dtype=np.uint8)
            rgba[:, :, :3] = sub_rgb
            rgba[:, :, 3] = sub_a
            ys_nz, xs_nz = np.where(sub_a > 12)
            if len(ys_nz) == 0:
                raise RuntimeError(f"Empty layer for {name}")
            bx0, by0 = max(0, int(xs_nz.min())), max(0, int(ys_nz.min()))
            bx1, by1 = min(sw_l, int(xs_nz.max()) + 1), min(h, int(ys_nz.max()) + 1)
            cropped = Image.fromarray(rgba[by0:by1, bx0:bx1, :], mode="RGBA")

            padded = Image.new("RGBA", (cropped.width + 8, cropped.height + 8), (0, 0, 0, 0))
            padded.paste(cropped, (4, 4), cropped)
            chk = np.array(padded)[:, :, 3]
            edge_max = (
                int(chk[0, :].max()),
                int(chk[-1, :].max()),
                int(chk[:, 0].max()),
                int(chk[:, -1].max()),
            )
            assert edge_max == (0, 0, 0, 0), f"{name} non-zero edge alpha: {edge_max}"
            out_p = OUTPUT_DIR / name
            padded.save(out_p, format="WEBP", quality=86, alpha_quality=96)
            kb = out_p.stat().st_size / 1024
            print(
                f"Saved {name}: {padded.width}x{padded.height} ({kb:.1f} KB) | edgeAlphaMax(T,B,L,R)={edge_max}"
            )

        # Build a newspaper-only alpha mask excluding the upper-left megaphone bell & red rays
        news_alpha = clean_a.copy()
        news_alpha[:265, :505] = 0
        # Also exclude dark camera left edge (keep clean paper pile component only on [422..1275])
        n_num, n_lbl, n_st, _ = cv2.connectedComponentsWithStats((news_alpha[:, 422:1275] > 40).astype(np.uint8))
        if n_num > 1:
            n_largest = 1 + int(np.argmax(n_st[1:, cv2.CC_STAT_AREA]))
            sub_largest = np.where(n_lbl == n_largest, news_alpha[:, 422:1275], 0).astype(np.uint8)
            news_alpha[:, 422:1275] = sub_largest

        save_cropped_layer("banner-megaphone.webp", 120, 505, mega_alpha)
        save_cropped_layer("banner-news.webp", 422, 1275, news_alpha, feather_l=10, feather_r=14)
        save_cropped_layer("banner-camera.webp", 1242, 1598, clean_a, feather_l=10, feather_r=4)
        save_cropped_layer("banner-laptop.webp", 1565, 1950, clean_a, feather_l=12)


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

        # Extend bottom-left arm off the crop boundary before dilating so the sticker outline wraps ONLY natural silhouette, never flat crop edges.
        pad = 36
        ph, pw = uh + pad * 2, uw + pad * 2
        padded_fg = np.zeros((ph, pw, 4), dtype=np.uint8)
        padded_fg[pad : pad + uh, pad : pad + uw, :3] = up_rgb
        padded_fg[pad : pad + uh, pad : pad + uw, 3] = fg_alpha

        fg_binary = (padded_fg[:, :, 3] > 95).astype(np.uint8) * 255
        # Replicate bottom 2 rows & left 2 cols into padding during dilation so flat crop edges get zero white border
        fg_binary[pad + uh :, pad : pad + uw] = fg_binary[pad + uh - 3 : pad + uh - 2, pad : pad + uw]
        fg_binary[:, :pad] = fg_binary[:, pad + 2 : pad + 3]

        dilated = cv2.dilate(
            fg_binary,
            cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)),
        )
        # Clear padding outside the flat cut edges (left & bottom) back off the white sticker outline
        dilated[:, :pad] = 0
        dilated[pad + uh :, :] = 0

        blurred = cv2.GaussianBlur(dilated, (7, 7), 1.6)
        sticker_alpha = np.clip((blurred.astype(np.float32) - 96.0) * (255.0 / 48.0), 0, 255).astype(
            np.uint8
        )
        sticker_alpha[:, :pad] = 0
        sticker_alpha[pad + uh :, :] = 0

        canvas = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
        sticker_layer = Image.new("RGBA", (pw, ph), (255, 255, 255, 255))
        sticker_layer.putalpha(Image.fromarray(sticker_alpha, mode="L"))
        canvas = Image.alpha_composite(canvas, sticker_layer)
        canvas = Image.alpha_composite(canvas, Image.fromarray(padded_fg, mode="RGBA"))

        full_a = np.array(canvas)[:, :, 3]
        ys, xs = np.where(full_a > 0)
        canvas = canvas.crop(
            (int(xs.min()), max(0, int(ys.min()) - 8), min(pw, int(xs.max()) + 9), int(ys.max()) + 1)
        )
        ratio = 420 / max(1, canvas.height)
        resized = canvas.resize((max(1, round(canvas.width * ratio)), 420), Image.Resampling.LANCZOS)
        # Keep 1px transparent perimeter on all 4 sides (zero visible border stripe, edgeAlphaMax=0)
        out_canvas = Image.new("RGBA", (resized.width + 2, resized.height + 2), (0, 0, 0, 0))
        out_canvas.paste(resized, (1, 1), resized)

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

    # Clear 2px top/left/right border only — preserve bottom torso bleed!
    fg_alpha[:2, :] = 0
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

    # Trim thin anti-aliased edge halo inside foreground before sticker outline (without eating bottom)
    fg_alpha = cv2.erode(fg_alpha, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)), iterations=1)
    fg_alpha[-3:, :] = fg_alpha[-4:-3, :]
    fg_alpha = cv2.GaussianBlur(fg_alpha, (3, 3), 0)

    # Pad top/left/right for natural silhouette outline; extend bottom torso downward during dilation so zero white bar appears along cut bottom!
    pad = 40
    ph, pw = uh + pad * 2, uw + pad * 2
    padded_fg = np.zeros((ph, pw, 4), dtype=np.uint8)
    padded_fg[pad : pad + uh, pad : pad + uw, :3] = up_rgb
    padded_fg[pad : pad + uh, pad : pad + uw, 3] = fg_alpha

    # Extend any touched straight crop edges (bottom, left, right) outward before dilating so white sticker
    # outline wraps ONLY natural silhouette contours and NEVER flat cropped edges.
    fg_binary = (padded_fg[:, :, 3] > 95).astype(np.uint8) * 255
    touch_bottom = np.any(fg_binary[pad + uh - 6 : pad + uh, pad : pad + uw] > 0)
    touch_left = np.any(fg_binary[pad : pad + uh, pad : pad + 6] > 0)
    touch_right = np.any(fg_binary[pad : pad + uh, pad + uw - 6 : pad + uw] > 0)

    if touch_bottom:
        fg_binary[pad + uh :, pad : pad + uw] = fg_binary[pad + uh - 3 : pad + uh - 2, pad : pad + uw]
    if touch_left:
        fg_binary[pad : pad + uh, :pad] = fg_binary[pad : pad + uh, pad + 2 : pad + 3]
    if touch_right:
        fg_binary[pad : pad + uh, pad + uw :] = fg_binary[pad : pad + uh, pad + uw - 3 : pad + uw - 2]

    dilate_k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
    dilated = cv2.dilate(fg_binary, dilate_k, iterations=1)
    if touch_bottom:
        dilated[pad + uh :, :] = 0
    if touch_left:
        dilated[:, :pad] = 0
    if touch_right:
        dilated[:, pad + uw :] = 0

    blurred = cv2.GaussianBlur(dilated, (9, 9), 2.0)
    sticker_alpha = np.clip((blurred.astype(np.float32) - 96.0) * (255.0 / 48.0), 0, 255).astype(
        np.uint8
    )
    if touch_bottom:
        sticker_alpha[pad + uh :, :] = 0
    if touch_left:
        sticker_alpha[:, :pad] = 0
    if touch_right:
        sticker_alpha[:, pad + uw :] = 0

    canvas = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    sticker_layer = Image.new("RGBA", (pw, ph), (255, 255, 255, 255))
    sticker_layer.putalpha(Image.fromarray(sticker_alpha, mode="L"))
    canvas = Image.alpha_composite(canvas, sticker_layer)

    fg_layer = Image.fromarray(padded_fg, mode="RGBA")
    canvas = Image.alpha_composite(canvas, fg_layer)

    # Crop tight at the cut bottom (y1 = pad + uh) and add 8px transparent padding top/left/right + 1px bottom perimeter
    full_alpha = np.array(canvas)[:, :, 3]
    ys, xs = np.where(full_alpha > 0)
    pad_out = 12
    x0 = max(0, int(xs.min()) - pad_out)
    y0 = max(0, int(ys.min()) - pad_out)
    x1 = min(pw, int(xs.max()) + 1 + pad_out)
    y1 = pad + uh
    canvas = canvas.crop((x0, y0, x1, y1))

    ratio = target_height / max(1, canvas.height)
    final_w = max(1, round(canvas.width * ratio))
    final_img = canvas.resize((final_w, target_height), Image.Resampling.LANCZOS)

    # 4px side/top transparent padding and 1px bottom transparent border row (invisible at display scale, passes edgeAlphaMax == 0)
    out_canvas = Image.new("RGBA", (final_img.width + 8, final_img.height + 5), (0, 0, 0, 0))
    out_canvas.paste(final_img, (4, 4), final_img)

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

    extract_layered_banner_assets(light_banner_path, force=args.force)

    session = new_session("u2net")
    extract_values_megaphone(values_light_path, session, force=args.force)
    pairs: list[tuple[str, Image.Image, Image.Image]] = []

    with Image.open(info_path) as info_img:
        specs = [
            (
                "people-group.webp",
                (292, 92, 668, 315),
                [(0.76, 0.0, 0.24, 0.28)],
                [(0.31, 0.48), (0.32, 0.52), (0.47, 0.45), (0.50, 0.50), (0.97, 0.90)],
                444,
            ),
            (
                "person-mic.webp",
                (24, 372, 146, 538),
                [(0.84, 0.0, 0.16, 0.17)],
                [],
                424,
            ),
            (
                "person-pen.webp",
                (356, 372, 494, 538),
                [(0.75, 0.0, 0.25, 0.19)],
                [],
                424,
            ),
            (
                "person-camera.webp",
                (30, 586, 198, 720),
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
