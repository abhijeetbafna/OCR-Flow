import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("OCR_FLOW_DATA_DIR", BASE_DIR / "data"))
UPLOAD_DIR = DATA_DIR / "uploads"
RENDER_DIR = DATA_DIR / "renders"
EXPORT_DIR = DATA_DIR / "exports"
DB_PATH = Path(os.getenv("OCR_FLOW_DB_PATH", DATA_DIR / "ocr_flow.db"))

TESSERACT_CMD = os.getenv("TESSERACT_CMD", "")
DEFAULT_DPI = int(os.getenv("OCR_FLOW_PDF_DPI", "200"))

for directory in (DATA_DIR, UPLOAD_DIR, RENDER_DIR, EXPORT_DIR):
    directory.mkdir(parents=True, exist_ok=True)
