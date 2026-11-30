from io import BytesIO
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import app


@pytest.fixture(autouse=True)
def isolated_env(tmp_path, monkeypatch):
    monkeypatch.setenv("OCR_FLOW_DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setenv("OCR_FLOW_DB_PATH", str(tmp_path / "data" / "test.db"))
    # Reload config paths for the test
    import app.config as cfg
    import app.database as db
    import app.services.document_service as doc_svc
    import app.services.export_service as exp_svc

    cfg.DATA_DIR = tmp_path / "data"
    cfg.UPLOAD_DIR = cfg.DATA_DIR / "uploads"
    cfg.RENDER_DIR = cfg.DATA_DIR / "renders"
    cfg.EXPORT_DIR = cfg.DATA_DIR / "exports"
    cfg.DB_PATH = cfg.DATA_DIR / "test.db"
    for d in (cfg.DATA_DIR, cfg.UPLOAD_DIR, cfg.RENDER_DIR, cfg.EXPORT_DIR):
        d.mkdir(parents=True, exist_ok=True)

    db.DB_PATH = cfg.DB_PATH
    doc_svc.UPLOAD_DIR = cfg.UPLOAD_DIR
    doc_svc.RENDER_DIR = cfg.RENDER_DIR
    exp_svc.EXPORT_DIR = cfg.EXPORT_DIR
    db.init_db()


def _make_sample_png() -> bytes:
    img = Image.new("RGB", (400, 200), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((40, 60), "Hello Invoice", fill=(20, 20, 20))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_upload_edit_preview_and_export():
    client = TestClient(app)

    with (
        patch("app.services.document_service.is_tesseract_available", return_value=True),
        patch(
            "app.services.document_service.extract_text_regions",
            return_value=[
                {
                    "id": "region-1",
                    "document_id": "ignored",
                    "page_number": 1,
                    "x": 38,
                    "y": 55,
                    "width": 120,
                    "height": 24,
                    "original_text": "Hello Invoice",
                    "edited_text": "Hello Invoice",
                    "confidence": 95.0,
                    "font_size": 18,
                    "font_family": "sans",
                    "font_weight": "normal",
                    "color": "#141414",
                    "bg_color": "#FFFFFF",
                    "align": "left",
                    "is_deleted": False,
                    "is_custom": False,
                }
            ],
        ),
    ):
        resp = client.post(
            "/api/documents/upload",
            files={"file": ("sample.png", _make_sample_png(), "image/png")},
        )
        assert resp.status_code == 200
        doc = resp.json()
        doc_id = doc["id"]
        assert doc["page_count"] == 1
        assert len(doc["pages"][0]["regions"]) == 1

    # Edit region text
    patch_resp = client.patch(
        f"/api/documents/{doc_id}/regions/region-1",
        json={"edited_text": "Updated Receipt", "color": "#1D4ED8"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["edited_text"] == "Updated Receipt"

    # Reconstructed preview
    preview_resp = client.get(f"/api/documents/{doc_id}/pages/1/preview")
    assert preview_resp.status_code == 200
    assert preview_resp.headers["content-type"] == "image/png"

    # Export as PDF
    export_resp = client.post(
        f"/api/documents/{doc_id}/export",
        json={"format": "pdf", "searchable": True},
    )
    assert export_resp.status_code == 200
    assert export_resp.headers["content-type"] == "application/pdf"
    assert export_resp.content.startswith(b"%PDF")

    # Export as PNG and JPG
    png_resp = client.post(
        f"/api/documents/{doc_id}/export",
        json={"format": "png", "page_number": 1},
    )
    assert png_resp.status_code == 200
    assert png_resp.headers["content-type"] == "image/png"

    jpg_resp = client.post(
        f"/api/documents/{doc_id}/export",
        json={"format": "jpg", "page_number": 1},
    )
    assert jpg_resp.status_code == 200
    assert jpg_resp.headers["content-type"] == "image/jpeg"


def test_multipage_pdf_and_custom_regions():
    import pymupdf

    pdf_doc = pymupdf.open()
    for i in range(2):
        page = pdf_doc.new_page(width=400, height=300)
        page.insert_text((50, 80), f"Page {i + 1} Content", fontsize=18)
    pdf_bytes = pdf_doc.tobytes()
    pdf_doc.close()

    client = TestClient(app)
    with patch("app.services.document_service.is_tesseract_available", return_value=False):
        resp = client.post(
            "/api/documents/upload",
            files={"file": ("scan.pdf", pdf_bytes, "application/pdf")},
        )
    assert resp.status_code == 200
    doc = resp.json()
    doc_id = doc["id"]
    assert doc["file_type"] == "pdf"
    assert doc["page_count"] == 2

    # Create a custom region on page 2
    create_resp = client.post(
        f"/api/documents/{doc_id}/regions",
        json={
            "page_number": 2,
            "x": 40,
            "y": 100,
            "width": 160,
            "height": 28,
            "original_text": "",
            "edited_text": "Added Note",
            "confidence": 100.0,
            "font_size": 16,
            "font_family": "sans",
            "font_weight": "bold",
            "color": "#111827",
            "bg_color": "#FFFFFF",
            "align": "left",
            "is_deleted": False,
            "is_custom": True,
        },
    )
    assert create_resp.status_code == 200
    region_id = create_resp.json()["id"]

    # Delete custom region
    del_resp = client.delete(f"/api/documents/{doc_id}/regions/{region_id}")
    assert del_resp.status_code == 200
    assert del_resp.json() == {"deleted": True}


def test_blank_document_and_rotate():
    client = TestClient(app)
    blank_resp = client.post("/api/documents/blank")
    assert blank_resp.status_code == 200
    doc = blank_resp.json()
    doc_id = doc["id"]
    assert doc["pages"][0]["width"] == 850
    assert doc["pages"][0]["height"] == 1100

    with patch("app.services.document_service.is_tesseract_available", return_value=False):
        rot_resp = client.post(
            f"/api/documents/{doc_id}/pages/1/rotate",
            json={"angle": 90},
        )
    assert rot_resp.status_code == 200
    rotated = rot_resp.json()
    assert rotated["pages"][0]["width"] == 1100
    assert rotated["pages"][0]["height"] == 850

