import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.config import RENDER_DIR
from app.database import get_connection, init_db, row_to_region
from app.models import (
    DocumentOut,
    DocumentSummaryOut,
    ExportRequest,
    RotateRequest,
    TextRegionCreate,
    TextRegionOut,
    TextRegionUpdate,
)
from app.services.document_service import (
    create_blank_document,
    create_document,
    delete_document,
    get_document,
    get_page_image_path,
    get_page_regions,
    list_documents,
    rerun_page_ocr,
    rotate_page,
)
from app.services.export_service import export_document
from app.services.ocr_service import is_tesseract_available
from app.services.reconstruct_service import save_reconstructed_preview

app = FastAPI(title="OCR-Flow API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/api/health")
def health_check() -> dict[str, object]:
    return {
        "status": "ok",
        "tesseract_available": is_tesseract_available(),
    }


@app.post("/api/documents/upload", response_model=DocumentOut)
async def upload_document(file: UploadFile = File(...)) -> dict[str, object]:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    try:
        return create_document(file.filename, content)  # type: ignore[return-value]
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/documents/blank", response_model=DocumentOut)
def new_blank_document() -> dict[str, object]:
    return create_blank_document()  # type: ignore[return-value]


@app.post("/api/documents/{doc_id}/pages/{page_number}/rotate", response_model=DocumentOut)
def rotate_document_page(
    doc_id: str, page_number: int, payload: RotateRequest
) -> dict[str, object]:
    try:
        return rotate_page(doc_id, page_number, payload.angle)  # type: ignore[return-value]
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/documents", response_model=list[DocumentSummaryOut])
def get_documents() -> list[dict[str, object]]:
    return list_documents()  # type: ignore[return-value]


@app.get("/api/documents/{doc_id}", response_model=DocumentOut)
def get_document_detail(doc_id: str) -> dict[str, object]:
    doc = get_document(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    return doc  # type: ignore[return-value]


@app.delete("/api/documents/{doc_id}")
def remove_document(doc_id: str) -> dict[str, bool]:
    if not delete_document(doc_id):
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"deleted": True}


@app.get("/api/documents/{doc_id}/pages/{page_number}/image")
def get_page_image(doc_id: str, page_number: int) -> FileResponse:
    path = get_page_image_path(doc_id, page_number)
    if not path or not path.exists():
        raise HTTPException(status_code=404, detail="Page image not found.")
    return FileResponse(path, media_type="image/png")


@app.get("/api/documents/{doc_id}/pages/{page_number}/preview")
def get_reconstructed_preview(doc_id: str, page_number: int) -> FileResponse:
    img_path = get_page_image_path(doc_id, page_number)
    if not img_path or not img_path.exists():
        raise HTTPException(status_code=404, detail="Page image not found.")
    regions = get_page_regions(doc_id, page_number)
    preview_path = RENDER_DIR / doc_id / f"preview_{page_number}.png"
    save_reconstructed_preview(str(img_path), regions, preview_path)
    return FileResponse(
        preview_path,
        media_type="image/png",
        headers={"Cache-Control": "no-store, no-cache, must-revalidate"},
    )


@app.post(
    "/api/documents/{doc_id}/pages/{page_number}/ocr",
    response_model=list[TextRegionOut],
)
def trigger_page_ocr(doc_id: str, page_number: int) -> list[dict[str, object]]:
    try:
        return rerun_page_ocr(doc_id, page_number)  # type: ignore[return-value]
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/api/documents/{doc_id}/regions", response_model=TextRegionOut)
def create_region(doc_id: str, payload: TextRegionCreate) -> dict[str, object]:
    doc = get_document(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    region_id = str(uuid.uuid4())
    with get_connection() as conn:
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
                region_id,
                doc_id,
                payload.page_number,
                payload.x,
                payload.y,
                payload.width,
                payload.height,
                payload.original_text,
                payload.edited_text,
                payload.confidence,
                payload.font_size,
                payload.font_family,
                payload.font_weight,
                payload.color,
                payload.bg_color,
                payload.align,
                int(payload.is_deleted),
                int(payload.is_custom),
            ),
        )
        row = conn.execute(
            "SELECT * FROM text_regions WHERE id = ?", (region_id,)
        ).fetchone()
    return row_to_region(row)  # type: ignore[return-value]


@app.patch("/api/documents/{doc_id}/regions/{region_id}", response_model=TextRegionOut)
def update_region(
    doc_id: str, region_id: str, payload: TextRegionUpdate
) -> dict[str, object]:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided for update.")

    if "is_deleted" in updates:
        updates["is_deleted"] = int(bool(updates["is_deleted"]))

    set_clause = ", ".join(f"{key} = ?" for key in updates)
    values = list(updates.values()) + [region_id, doc_id]

    with get_connection() as conn:
        cur = conn.execute(
            f"UPDATE text_regions SET {set_clause} WHERE id = ? AND document_id = ?",
            values,
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Text region not found.")
        row = conn.execute(
            "SELECT * FROM text_regions WHERE id = ?", (region_id,)
        ).fetchone()
    return row_to_region(row)  # type: ignore[return-value]


@app.delete("/api/documents/{doc_id}/regions/{region_id}")
def delete_region(doc_id: str, region_id: str) -> dict[str, bool]:
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM text_regions WHERE id = ? AND document_id = ?",
            (region_id, doc_id),
        )
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Text region not found.")
    return {"deleted": True}


@app.post("/api/documents/{doc_id}/export")
def export_doc(doc_id: str, payload: ExportRequest) -> FileResponse:
    try:
        out_path, media_type = export_document(
            doc_id,
            fmt=payload.format,
            page_number=payload.page_number,
            searchable=payload.searchable,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return FileResponse(
        out_path,
        media_type=media_type,
        filename=Path(out_path).name,
    )
