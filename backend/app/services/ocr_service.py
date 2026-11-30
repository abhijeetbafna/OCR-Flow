import os
import shutil
import uuid
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import pytesseract
from PIL import Image

from app.config import TESSERACT_CMD


def _resolve_tesseract_cmd() -> str | None:
    if TESSERACT_CMD and Path(TESSERACT_CMD).exists():
        return TESSERACT_CMD
    on_path = shutil.which("tesseract")
    if on_path:
        return on_path
    candidates = [
        Path("C:/Program Files/Tesseract-OCR/tesseract.exe"),
        Path("C:/Program Files (x86)/Tesseract-OCR/tesseract.exe"),
        Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/Tesseract-OCR/tesseract.exe",
    ]
    for candidate in candidates:
        if candidate.exists():
            return str(candidate)
    return None


_resolved_cmd = _resolve_tesseract_cmd()
if _resolved_cmd:
    pytesseract.pytesseract.tesseract_cmd = _resolved_cmd


def is_tesseract_available() -> bool:
    """Check if the Tesseract OCR binary is accessible."""
    cmd = _resolve_tesseract_cmd()
    if cmd:
        pytesseract.pytesseract.tesseract_cmd = cmd
        return True
    return False


def _rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    return "#{:02X}{:02X}{:02X}".format(
        int(max(0, min(255, rgb[0]))),
        int(max(0, min(255, rgb[1]))),
        int(max(0, min(255, rgb[2]))),
    )


def _sample_colors(
    image_rgb: np.ndarray, x: int, y: int, w: int, h: int
) -> tuple[str, str]:
    """Estimate foreground text color and background color inside a bounding box."""
    img_h, img_w = image_rgb.shape[:2]
    x0 = max(0, x)
    y0 = max(0, y)
    x1 = min(img_w, x + w)
    y1 = min(img_h, y + h)

    if x1 <= x0 or y1 <= y0:
        return "#111827", "#FFFFFF"

    patch = image_rgb[y0:y1, x0:x1]
    gray = cv2.cvtColor(patch, cv2.COLOR_RGB2GRAY)

    # Otsu threshold separates ink from background.
    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    # Check border pixels to determine whether background is light or dark.
    border_pixels = np.concatenate(
        [gray[0, :], gray[-1, :], gray[:, 0], gray[:, -1]]
    )
    bg_is_light = float(np.median(border_pixels)) >= 128.0

    if bg_is_light:
        fg_mask = binary == 0
        bg_mask = binary == 255
    else:
        fg_mask = binary == 255
        bg_mask = binary == 0

    fg_pixels = patch[fg_mask]
    bg_pixels = patch[bg_mask]

    if len(fg_pixels) == 0:
        fg_color = (255, 255, 255) if not bg_is_light else (17, 24, 39)
    else:
        # Use the core ink pixels (avoiding anti-aliased edges) for crisp color matching.
        fg_luma = np.mean(fg_pixels, axis=1)
        if bg_is_light:
            core_thresh = np.percentile(fg_luma, 30)
            core_pixels = fg_pixels[fg_luma <= core_thresh]
        else:
            core_thresh = np.percentile(fg_luma, 70)
            core_pixels = fg_pixels[fg_luma >= core_thresh]
        sample = core_pixels if len(core_pixels) > 0 else fg_pixels
        fg_med = np.median(sample, axis=0)
        fg_color = (int(fg_med[0]), int(fg_med[1]), int(fg_med[2]))

    if len(bg_pixels) == 0:
        bg_color = (255, 255, 255) if bg_is_light else (19, 94, 112)
    else:
        bg_med = np.median(bg_pixels, axis=0)
        bg_color = (int(bg_med[0]), int(bg_med[1]), int(bg_med[2]))

    return _rgb_to_hex(fg_color), _rgb_to_hex(bg_color)


def _estimate_font_style(
    image_rgb: np.ndarray,
    x: int,
    y: int,
    w: int,
    h: int,
    words: list[dict[str, Any]],
) -> tuple[str, str]:
    """
    Heuristically estimate font family ('sans', 'mono') and weight ('normal', 'bold')
    from ink stroke thickness and per-word character aspect ratio.
    """
    img_h, img_w = image_rgb.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(img_w, x + w), min(img_h, y + h)
    if x1 <= x0 or y1 <= y0 or h < 8:
        return "sans", "normal"

    patch = image_rgb[y0:y1, x0:x1]
    gray = cv2.cvtColor(patch, cv2.COLOR_RGB2GRAY)

    border_pixels = np.concatenate(
        [gray[0, :], gray[-1, :], gray[:, 0], gray[:, -1]]
    )
    bg_is_light = float(np.median(border_pixels)) >= 128.0
    thresh_flag = cv2.THRESH_BINARY_INV if bg_is_light else cv2.THRESH_BINARY
    _, binary = cv2.threshold(gray, 0, 255, thresh_flag + cv2.THRESH_OTSU)

    ink_pixels = int(np.count_nonzero(binary))
    ink_ratio = ink_pixels / max(1, binary.size)

    # Distance transform measures half-stroke width on foreground ink pixels.
    dist = cv2.distanceTransform(binary, cv2.DIST_L2, 3)
    fg_dist = dist[binary > 0]
    median_half_stroke = float(np.median(fg_dist)) if len(fg_dist) > 0 else 1.0
    stroke_to_height = (median_half_stroke * 2.0) / max(1, h)

    font_weight = (
        "bold"
        if (stroke_to_height >= 0.24 and ink_ratio >= 0.30) or ink_ratio >= 0.44
        else "normal"
    )

    # Per-word monospace check (immune to inter-column or multi-space gaps).
    word_ratios = [
        (wd["w"] / len(wd["text"])) / max(1, wd["h"])
        for wd in words
        if len(wd["text"]) >= 3 and wd["h"] >= 8
    ]
    if word_ratios and float(np.median(word_ratios)) >= 0.58 and ink_ratio < 0.28:
        return "mono", font_weight

    return "sans", font_weight


def _preprocess_for_ocr(image_bgr: np.ndarray) -> Image.Image:
    """Flatten uneven camera lighting and sharpen text before running Tesseract."""
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    # Estimate smooth background illumination and normalize to crisp white paper.
    bg = cv2.GaussianBlur(gray, (51, 51), 0)
    bg = np.maximum(bg, 1)
    normalized = cv2.divide(gray, bg, scale=255)
    clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
    enhanced = clahe.apply(normalized)
    return Image.fromarray(enhanced)


def extract_text_regions(
    image_path: str, document_id: str, page_number: int
) -> list[dict[str, Any]]:
    """Run Tesseract OCR and group words into editable line-level text regions."""
    image_bgr = cv2.imread(image_path)
    if image_bgr is None:
        raise ValueError(f"Could not read image at {image_path}")

    image_rgb = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2RGB)
    pil_for_ocr = _preprocess_for_ocr(image_bgr)

    data = pytesseract.image_to_data(
        pil_for_ocr,
        output_type=pytesseract.Output.DICT,
        config="--oem 3 --psm 3",
    )

    lines: dict[tuple[int, int, int], list[dict[str, Any]]] = {}
    n_items = len(data["text"])

    for i in range(n_items):
        text = (data["text"][i] or "").strip()
        if not text:
            continue
        conf = float(data["conf"][i]) if str(data["conf"][i]) != "-1" else -1.0
        # Keep all recognized tokens (conf >= 0), including short numbers & punctuation like 32, -, :.
        if conf < 0:
            continue

        key = (
            int(data["block_num"][i]),
            int(data["par_num"][i]),
            int(data["line_num"][i]),
        )
        lines.setdefault(key, []).append(
            {
                "text": text,
                "x": int(data["left"][i]),
                "y": int(data["top"][i]),
                "w": int(data["width"][i]),
                "h": int(data["height"][i]),
                "conf": conf,
            }
        )

    # Split each Tesseract line into sub-segments when there is a large horizontal gap
    # (e.g. table columns, label + right-aligned amount).
    segments: list[list[dict[str, Any]]] = []
    for _, words in lines.items():
        words.sort(key=lambda item: item["x"])
        avg_h = max(10, int(round(sum(w["h"] for w in words) / len(words))))
        gap_threshold = max(24, int(avg_h * 1.6))

        current_seg: list[dict[str, Any]] = [words[0]]
        for word in words[1:]:
            prev = current_seg[-1]
            gap = word["x"] - (prev["x"] + prev["w"])
            if gap > gap_threshold:
                segments.append(current_seg)
                current_seg = [word]
            else:
                current_seg.append(word)
        segments.append(current_seg)

    regions: list[dict[str, Any]] = []
    for words in segments:
        x0 = min(w["x"] for w in words)
        y0 = min(w["y"] for w in words)
        x1 = max(w["x"] + w["w"] for w in words)
        y1 = max(w["y"] + w["h"] for w in words)

        width = max(1, x1 - x0)
        height = max(1, y1 - y0)
        line_text = " ".join(w["text"] for w in words)
        avg_conf = sum(w["conf"] for w in words) / len(words)

        fg_hex, bg_hex = _sample_colors(image_rgb, x0, y0, width, height)
        font_family, font_weight = _estimate_font_style(
            image_rgb, x0, y0, width, height, words
        )
        # Use median alphanumeric word height so skewed lines or stray '_' don't inflate size.
        alpha_heights = [
            wd["h"] for wd in words if any(ch.isalnum() for ch in wd["text"])
        ]
        ref_height = int(round(float(np.median(alpha_heights)))) if alpha_heights else height
        has_descender = any(ch in "gjpqy" for ch in line_text)
        scale_factor = 1.04 if has_descender else 1.24
        estimated_font_size = max(10, min(140, int(round(ref_height * scale_factor))))

        regions.append(
            {
                "id": str(uuid.uuid4()),
                "document_id": document_id,
                "page_number": page_number,
                "x": x0,
                "y": y0,
                "width": width,
                "height": height,
                "original_text": line_text,
                "edited_text": line_text,
                "confidence": round(avg_conf, 2),
                "font_size": estimated_font_size,
                "font_family": font_family,
                "font_weight": font_weight,
                "color": fg_hex,
                "bg_color": bg_hex,
                "align": "left",
                "is_deleted": False,
                "is_custom": False,
            }
        )

    return regions
