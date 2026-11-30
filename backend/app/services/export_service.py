from io import BytesIO
from pathlib import Path

import fitz  # PyMuPDF

from app.config import EXPORT_DIR
from app.services.document_service import get_document, get_page_image_path, get_page_regions
from app.services.reconstruct_service import reconstruct_page_image


def export_document(
    doc_id: str,
    fmt: str = "pdf",
    page_number: int | None = None,
    searchable: bool = True,
) -> tuple[Path, str]:
    """
    Export the modified document as PNG, JPG, or multi-page searchable PDF.
    Returns (file_path, media_type).
    """
    doc = get_document(doc_id)
    if not doc:
        raise ValueError("Document not found.")

    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    stem = Path(doc["filename"]).stem

    if fmt in ("png", "jpg"):
        target_page = page_number or 1
        img_path = get_page_image_path(doc_id, target_page)
        if not img_path or not img_path.exists():
            raise ValueError(f"Page {target_page} not found.")

        regions = get_page_regions(doc_id, target_page)
        reconstructed = reconstruct_page_image(str(img_path), regions)

        ext = "png" if fmt == "png" else "jpg"
        out_path = EXPORT_DIR / f"{stem}_page{target_page}.{ext}"
        if fmt == "jpg":
            reconstructed.convert("RGB").save(out_path, format="JPEG", quality=95)
            return out_path, "image/jpeg"
        reconstructed.save(out_path, format="PNG")
        return out_path, "image/png"

    if fmt == "pdf":
        out_path = EXPORT_DIR / f"{stem}_edited.pdf"
        pdf_out = fitz.open()
        pages_to_export = (
            [p for p in doc["pages"] if p["page_number"] == page_number]
            if page_number is not None
            else doc["pages"]
        )
        if not pages_to_export:
            raise ValueError("No matching pages to export.")

        for p in pages_to_export:
            p_num = p["page_number"]
            img_path = get_page_image_path(doc_id, p_num)
            if not img_path or not img_path.exists():
                continue

            regions = get_page_regions(doc_id, p_num)
            reconstructed = reconstruct_page_image(str(img_path), regions)
            w, h = reconstructed.size

            buf = BytesIO()
            reconstructed.save(buf, format="PNG")
            buf.seek(0)

            pdf_page = pdf_out.new_page(width=w, height=h)
            pdf_page.insert_image(fitz.Rect(0, 0, w, h), stream=buf.getvalue())

            # Embed an invisible text layer so the exported PDF is searchable & copyable.
            if searchable:
                for r in regions:
                    if r["is_deleted"] or not r["edited_text"].strip():
                        continue
                    pdf_page.insert_text(
                        fitz.Point(r["x"], r["y"] + max(10, int(r["height"] * 0.8))),
                        r["edited_text"],
                        fontsize=max(8, int(r["font_size"] * 0.85)),
                        render_mode=3,  # Invisible text layer
                    )

        pdf_out.save(str(out_path))
        pdf_out.close()
        return out_path, "application/pdf"

    raise ValueError(f"Unsupported export format: {fmt}")
