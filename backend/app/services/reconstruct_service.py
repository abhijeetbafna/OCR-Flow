from pathlib import Path
from typing import Any

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT_CANDIDATES: dict[tuple[str, str], list[str]] = {
    ("sans", "normal"): [
        "arial.ttf",
        "LiberationSans-Regular.ttf",
        "DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ],
    ("sans", "bold"): [
        "arialbd.ttf",
        "LiberationSans-Bold.ttf",
        "DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
    ],
    ("arial", "normal"): ["C:/Windows/Fonts/arial.ttf", "arial.ttf", "DejaVuSans.ttf"],
    ("arial", "bold"): ["C:/Windows/Fonts/arialbd.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"],
    ("calibri", "normal"): ["C:/Windows/Fonts/calibri.ttf", "calibri.ttf", "C:/Windows/Fonts/arial.ttf"],
    ("calibri", "bold"): ["C:/Windows/Fonts/calibrib.ttf", "calibrib.ttf", "C:/Windows/Fonts/arialbd.ttf"],
    ("verdana", "normal"): ["C:/Windows/Fonts/verdana.ttf", "verdana.ttf", "C:/Windows/Fonts/arial.ttf"],
    ("verdana", "bold"): ["C:/Windows/Fonts/verdanab.ttf", "verdanab.ttf", "C:/Windows/Fonts/arialbd.ttf"],
    ("tahoma", "normal"): ["C:/Windows/Fonts/tahoma.ttf", "tahoma.ttf", "C:/Windows/Fonts/arial.ttf"],
    ("tahoma", "bold"): ["C:/Windows/Fonts/tahomabd.ttf", "tahomabd.ttf", "C:/Windows/Fonts/arialbd.ttf"],
    ("serif", "normal"): [
        "times.ttf",
        "LiberationSerif-Regular.ttf",
        "DejaVuSerif.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
        "C:/Windows/Fonts/times.ttf",
    ],
    ("serif", "bold"): [
        "timesbd.ttf",
        "LiberationSerif-Bold.ttf",
        "DejaVuSerif-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
        "C:/Windows/Fonts/timesbd.ttf",
    ],
    ("times", "normal"): ["C:/Windows/Fonts/times.ttf", "times.ttf", "DejaVuSerif.ttf"],
    ("times", "bold"): ["C:/Windows/Fonts/timesbd.ttf", "timesbd.ttf", "DejaVuSerif-Bold.ttf"],
    ("georgia", "normal"): ["C:/Windows/Fonts/georgia.ttf", "georgia.ttf", "C:/Windows/Fonts/times.ttf"],
    ("georgia", "bold"): ["C:/Windows/Fonts/georgiab.ttf", "georgiab.ttf", "C:/Windows/Fonts/timesbd.ttf"],
    ("garamond", "normal"): ["C:/Windows/Fonts/GARA.TTF", "C:/Windows/Fonts/times.ttf"],
    ("garamond", "bold"): ["C:/Windows/Fonts/GARABD.TTF", "C:/Windows/Fonts/timesbd.ttf"],
    ("mono", "normal"): [
        "cour.ttf",
        "LiberationMono-Regular.ttf",
        "DejaVuSansMono.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
        "C:/Windows/Fonts/cour.ttf",
    ],
    ("mono", "bold"): [
        "courbd.ttf",
        "LiberationMono-Bold.ttf",
        "DejaVuSansMono-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
        "C:/Windows/Fonts/courbd.ttf",
    ],
    ("courier", "normal"): ["C:/Windows/Fonts/cour.ttf", "cour.ttf", "DejaVuSansMono.ttf"],
    ("courier", "bold"): ["C:/Windows/Fonts/courbd.ttf", "courbd.ttf", "DejaVuSansMono-Bold.ttf"],
    ("consolas", "normal"): ["C:/Windows/Fonts/consola.ttf", "consola.ttf", "C:/Windows/Fonts/cour.ttf"],
    ("consolas", "bold"): ["C:/Windows/Fonts/consolab.ttf", "consolab.ttf", "C:/Windows/Fonts/courbd.ttf"],
}


def _load_font(
    font_family: str, font_weight: str, font_size: int
) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = FONT_CANDIDATES.get(
        (font_family, font_weight), FONT_CANDIDATES[("sans", "normal")]
    )
    for path in candidates:
        try:
            return ImageFont.truetype(path, size=font_size)
        except OSError:
            continue
    return ImageFont.load_default()


def _hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    cleaned = hex_color.lstrip("#")
    if len(cleaned) != 6:
        return (17, 24, 39)
    try:
        return (
            int(cleaned[0:2], 16),
            int(cleaned[2:4], 16),
            int(cleaned[4:6], 16),
        )
    except ValueError:
        return (17, 24, 39)


def _needs_reconstruction(region: dict[str, Any]) -> bool:
    if region["is_custom"]:
        return not region["is_deleted"] and bool(region["edited_text"].strip())
    if region["is_deleted"]:
        return True
    return (
        region["edited_text"] != region["original_text"]
        or region["align"] != "left"
        or region["font_family"] not in ("sans", "mono")
    )


def reconstruct_page_image(
    source_image_path: str, regions: list[dict[str, Any]]
) -> Image.Image:
    """
    Reconstruct a document page by:
    1. Creating an inpainting mask over modified/deleted original text regions.
    2. Using OpenCV Telea inpainting to cleanly reconstruct the background.
    3. Rendering replacement and custom text with Pillow.
    """
    image_bgr = cv2.imread(source_image_path)
    if image_bgr is None:
        raise ValueError(f"Could not read image at {source_image_path}")

    img_h, img_w = image_bgr.shape[:2]
    mask = np.zeros((img_h, img_w), dtype=np.uint8)

    inpaint_targets = [
        r
        for r in regions
        if not r["is_custom"] and _needs_reconstruction(r)
    ]

    for r in inpaint_targets:
        pad_x = max(3, int(r["height"] * 0.15))
        pad_y = max(3, int(r["height"] * 0.15))
        x0 = max(0, r["x"] - pad_x)
        y0 = max(0, r["y"] - pad_y)
        x1 = min(img_w, r["x"] + r["width"] + pad_x)
        y1 = min(img_h, r["y"] + r["height"] + pad_y)
        cv2.rectangle(mask, (x0, y0), (x1, y1), 255, thickness=-1)

    if np.any(mask):
        reconstructed_bgr = cv2.inpaint(
            image_bgr, mask, inpaintRadius=4, flags=cv2.INPAINT_TELEA
        )
    else:
        reconstructed_bgr = image_bgr

    reconstructed_rgb = cv2.cvtColor(reconstructed_bgr, cv2.COLOR_BGR2RGB)
    pil_image = Image.fromarray(reconstructed_rgb)
    draw = ImageDraw.Draw(pil_image)

    for r in regions:
        if r["is_deleted"] or not r["edited_text"].strip():
            continue
        if not _needs_reconstruction(r):
            continue

        font = _load_font(r["font_family"], r["font_weight"], r["font_size"])
        color_rgb = _hex_to_rgb(r["color"])
        text = r["edited_text"]

        bbox = draw.textbbox((0, 0), text, font=font)
        text_w = bbox[2] - bbox[0]
        text_h = bbox[3] - bbox[1]

        if r["align"] == "center":
            draw_x = r["x"] + max(0, (r["width"] - text_w) // 2)
        elif r["align"] == "right":
            draw_x = r["x"] + max(0, r["width"] - text_w)
        else:
            draw_x = r["x"]

        draw_y = r["y"] + max(0, (r["height"] - text_h) // 2) - bbox[1]
        draw.text((draw_x, draw_y), text, font=font, fill=color_rgb)

    return pil_image


def save_reconstructed_preview(
    source_image_path: str, regions: list[dict[str, Any]], output_path: Path
) -> Path:
    """Render and save a reconstructed PNG preview to disk."""
    img = reconstruct_page_image(source_image_path, regions)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(output_path, format="PNG")
    return output_path
