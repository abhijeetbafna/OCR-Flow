import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF
from PIL import Image

from app.config import DEFAULT_DPI, RENDER_DIR, UPLOAD_DIR
from app.database import get_connection, row_to_region
from app.services.ocr_service import extract_text_regions, is_tesseract_available

ALLOWED_IMAGE_EXTS = {".png", ".jpg", ".jpeg"}
ALLOWED_PDF_EXTS = {".pdf"}


def _render_pdf_pages(pdf_path: Path, doc_render_dir: Path) -> list[dict[str, Any]]:
    doc_render_dir.mkdir(parents=True, exist_ok=True)
    pages: list[dict[str, Any]] = []

    with fitz.open(pdf_path) as pdf:
        zoom = DEFAULT_DPI / 72.0
        matrix = fitz.Matrix(zoom, zoom)
        for index, page in enumerate(pdf, start=1):
            pix = page.get_pixmap(matrix=matrix, alpha=False)
            out_path = doc_render_dir / f"page_{index}.png"
            pix.save(str(out_path))
            pages.append(
                {
                    "page_number": index,
                    "image_path": str(out_path),
                    "width": pix.width,
                    "height": pix.height,
                }
            )
    return pages


def _prepare_image_page(image_path: Path, doc_render_dir: Path) -> list[dict[str, Any]]:
    doc_render_dir.mkdir(parents=True, exist_ok=True)
    out_path = doc_render_dir / "page_1.png"
    with Image.open(image_path) as img:
        rgb = img.convert("RGB")
        rgb.save(out_path, format="PNG")
        width, height = rgb.size
    return [
        {
            "page_number": 1,
            "image_path": str(out_path),
            "width": width,
            "height": height,
        }
    ]


def create_document(filename: str, content: bytes) -> dict[str, Any]:
    """Store uploaded document, render pages, run OCR, and persist in SQLite."""
    ext = Path(filename).suffix.lower()
    if ext in ALLOWED_IMAGE_EXTS:
        file_type = "image"
    elif ext in ALLOWED_PDF_EXTS:
        file_type = "pdf"
    else:
        raise ValueError("Unsupported file format. Please upload JPG, PNG, or PDF.")

    doc_id = str(uuid.uuid4())
    doc_upload_dir = UPLOAD_DIR / doc_id
    doc_upload_dir.mkdir(parents=True, exist_ok=True)
    source_path = doc_upload_dir / Path(filename).name
    source_path.write_bytes(content)

    doc_render_dir = RENDER_DIR / doc_id
    pages = (
        _render_pdf_pages(source_path, doc_render_dir)
        if file_type == "pdf"
        else _prepare_image_page(source_path, doc_render_dir)
    )

    if not pages:
        raise ValueError("Document contains no renderable pages.")

    created_at = datetime.now(timezone.utc).isoformat()
    ocr_enabled = is_tesseract_available()

    all_regions: list[dict[str, Any]] = []
    if ocr_enabled:
        for page in pages:
            page_regions = extract_text_regions(
                page["image_path"], doc_id, page["page_number"]
            )
            all_regions.extend(page_regions)

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO documents (id, filename, file_type, source_path, page_count, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (doc_id, filename, file_type, str(source_path), len(pages), created_at),
        )
        for page in pages:
            conn.execute(
                """
                INSERT INTO pages (document_id, page_number, image_path, width, height)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    doc_id,
                    page["page_number"],
                    page["image_path"],
                    page["width"],
                    page["height"],
                ),
            )
        for r in all_regions:
            conn.execute(
                """
                INSERT INTO text_regions (
                    id, document_id, page_number, x, y, width, height,
                    original_text, edited_text, confidence, font_size,
                    font_family, font_weight, color, bg_color, align,
                    is_deleted, is_custom
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    r["id"],
                    doc_id,
                    r["page_number"],
                    r["x"],
                    r["y"],
                    r["width"],
                    r["height"],
                    r["original_text"],
                    r["edited_text"],
                    r["confidence"],
                    r["font_size"],
                    r["font_family"],
                    r["font_weight"],
                    r["color"],
                    r["bg_color"],
                    r["align"],
                    int(r["is_deleted"]),
                    int(r["is_custom"]),
                ),
            )

    return get_document(doc_id)  # type: ignore[return-value]


def list_documents() -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, filename, file_type, page_count, created_at
            FROM documents
            ORDER BY created_at DESC
            """
        ).fetchall()
    return [dict(row) for row in rows]


def get_document(doc_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        doc_row = conn.execute(
            "SELECT * FROM documents WHERE id = ?", (doc_id,)
        ).fetchone()
        if not doc_row:
            return None

        page_rows = conn.execute(
            "SELECT * FROM pages WHERE document_id = ? ORDER BY page_number ASC",
            (doc_id,),
        ).fetchall()
        region_rows = conn.execute(
            "SELECT * FROM text_regions WHERE document_id = ? ORDER BY page_number ASC, y ASC, x ASC",
            (doc_id,),
        ).fetchall()

    regions_by_page: dict[int, list[dict[str, Any]]] = {}
    for r_row in region_rows:
        region = row_to_region(r_row)
        regions_by_page.setdefault(region["page_number"], []).append(region)

    pages = [
        {
            "page_number": p["page_number"],
            "width": p["width"],
            "height": p["height"],
            "image_url": f"/api/documents/{doc_id}/pages/{p['page_number']}/image",
            "regions": regions_by_page.get(p["page_number"], []),
        }
        for p in page_rows
    ]

    return {
        "id": doc_row["id"],
        "filename": doc_row["filename"],
        "file_type": doc_row["file_type"],
        "page_count": doc_row["page_count"],
        "created_at": doc_row["created_at"],
        "pages": pages,
    }


def delete_document(doc_id: str) -> bool:
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
        deleted = cur.rowcount > 0

    if deleted:
        shutil.rmtree(UPLOAD_DIR / doc_id, ignore_errors=True)
        shutil.rmtree(RENDER_DIR / doc_id, ignore_errors=True)
    return deleted


def get_page_image_path(doc_id: str, page_number: int) -> Path | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT image_path FROM pages WHERE document_id = ? AND page_number = ?",
            (doc_id, page_number),
        ).fetchone()
    if not row:
        return None
    return Path(row["image_path"])


def get_page_regions(doc_id: str, page_number: int) -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM text_regions WHERE document_id = ? AND page_number = ? ORDER BY y ASC, x ASC",
            (doc_id, page_number),
        ).fetchall()
    return [row_to_region(r) for r in rows]


def rerun_page_ocr(doc_id: str, page_number: int) -> list[dict[str, Any]]:
    """Re-run Tesseract OCR for a single page, replacing non-custom regions."""
    image_path = get_page_image_path(doc_id, page_number)
    if not image_path or not image_path.exists():
        raise ValueError("Page not found.")
    if not is_tesseract_available():
        raise RuntimeError(
            "Tesseract OCR binary is not installed or not found on PATH."
        )

    regions = extract_text_regions(str(image_path), doc_id, page_number)
    with get_connection() as conn:
        conn.execute(
            "DELETE FROM text_regions WHERE document_id = ? AND page_number = ? AND is_custom = 0",
            (doc_id, page_number),
        )
        for r in regions:
            conn.execute(
                """
                INSERT INTO text_regions (
                    id, document_id, page_number, x, y, width, height,
                    original_text, edited_text, confidence, font_size,
                    font_family, font_weight, color, bg_color, align,
                    is_deleted, is_custom
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    r["id"],
                    doc_id,
                    r["page_number"],
                    r["x"],
                    r["y"],
                    r["width"],
                    r["height"],
                    r["original_text"],
                    r["edited_text"],
                    r["confidence"],
                    r["font_size"],
                    r["font_family"],
                    r["font_weight"],
                    r["color"],
                    r["bg_color"],
                    r["align"],
                    int(r["is_deleted"]),
                    int(r["is_custom"]),
                ),
            )
    return get_page_regions(doc_id, page_number)


def create_blank_document(width: int = 850, height: int = 1100) -> dict[str, Any]:
    """Create a blank white single-page document for creating text from scratch."""
    doc_id = str(uuid.uuid4())
    doc_render_dir = RENDER_DIR / doc_id
    doc_render_dir.mkdir(parents=True, exist_ok=True)
    out_path = doc_render_dir / "page_1.png"

    blank = Image.new("RGB", (width, height), color=(255, 255, 255))
    blank.save(out_path, format="PNG")

    created_at = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO documents (id, filename, file_type, source_path, page_count, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (doc_id, "untitled.png", "image", str(out_path), 1, created_at),
        )
        conn.execute(
            """
            INSERT INTO pages (document_id, page_number, image_path, width, height)
            VALUES (?, ?, ?, ?, ?)
            """,
            (doc_id, 1, str(out_path), width, height),
        )
    return get_document(doc_id)  # type: ignore[return-value]


def rotate_page(doc_id: str, page_number: int, angle: int) -> dict[str, Any]:
    """
    Rotate a page image clockwise by 90, 180, or 270 (-90) degrees,
    update page dimensions, and transform/re-detect text regions.
    """
    image_path = get_page_image_path(doc_id, page_number)
    if not image_path or not image_path.exists():
        raise ValueError("Page not found.")

    norm_angle = angle % 360
    if norm_angle not in (90, 180, 270):
        raise ValueError("Angle must be 90, -90, 180, or 270.")

    with Image.open(image_path) as img:
        old_w, old_h = img.size
        if norm_angle == 90:
            rotated = img.transpose(Image.Transpose.ROTATE_270)
        elif norm_angle == 180:
            rotated = img.transpose(Image.Transpose.ROTATE_180)
        else:
            rotated = img.transpose(Image.Transpose.ROTATE_90)
        new_w, new_h = rotated.size
        rotated.save(image_path, format="PNG")

    existing_regions = get_page_regions(doc_id, page_number)
    with get_connection() as conn:
        conn.execute(
            "UPDATE pages SET width = ?, height = ? WHERE document_id = ? AND page_number = ?",
            (new_w, new_h, doc_id, page_number),
        )

        # Transform custom regions (and existing regions if Tesseract is unavailable).
        for r in existing_regions:
            rx, ry, rw, rh = r["x"], r["y"], r["width"], r["height"]
            if norm_angle == 90:
                nx, ny, nw, nh = old_h - (ry + rh), rx, rh, rw
            elif norm_angle == 180:
                nx, ny, nw, nh = old_w - (rx + rw), old_h - (ry + rh), rw, rh
            else:
                nx, ny, nw, nh = ry, old_w - (rx + rw), rh, rw

            conn.execute(
                "UPDATE text_regions SET x = ?, y = ?, width = ?, height = ? WHERE id = ?",
                (max(0, nx), max(0, ny), max(1, nw), max(1, nh), r["id"]),
            )

    if is_tesseract_available():
        rerun_page_ocr(doc_id, page_number)

    return get_document(doc_id)  # type: ignore[return-value]
