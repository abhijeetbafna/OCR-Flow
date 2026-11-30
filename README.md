# OCR-Flow

**Free, open-source Image & Scanned PDF Text Editor** — upload JPG, PNG, or multi-page scanned PDFs, automatically detect printed text regions, edit text directly in place while preserving layout, and export as PNG, JPG, or a searchable PDF.

---

## Key Features

- **Landing Page & End-to-End Pipeline**: Interactive sample invoice demo, drag-and-drop upload, and a 5-stage progress stepper (`Upload` → `OCR Scan` → `Edit In Place` → `Reconstruct` → `Export`).
- **Tesseract OCR + Column-Aware Splitting**: Extracts word/line bounding boxes, splits multi-column lines on horizontal gaps, samples foreground/background ink colors, and estimates em-square font sizes and bold weights.
- **In-Place Text Editing**: Double-click any detected text region to edit directly on the document, or use **Add Text** / **New Blank Page** to insert new text boxes.
- **OpenCV Inpainting & Pillow Reconstruction**: Removes original text cleanly with `cv2.inpaint` (`INPAINT_TELEA`) and renders replacement text with matched font family (`Arial`, `Calibri`, `Verdana`, `Tahoma`, `Times New Roman`, `Georgia`, `Garamond`, `Courier New`, `Consolas`, `Sans`, `Serif`, `Mono`), size, bold weight, color, and alignment.
- **Workspace Controls**: Page rotation (90° CW / CCW), Fit-to-Screen-Width zoom, collapsible left sidebar, Undo/Redo history, and live **Preview** before export.
- **Multi-Format Export**: Download modified pages as **PNG**, **JPG**, or **multi-page searchable PDF** (with an invisible text layer embedded via PyMuPDF).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS v4, Lucide Icons |
| Design System | [GOLD Design System](https://github.com/designsystemau/gold-design-system) & [Opensource UI](https://opensourceui.in/) |
| Backend | Python 3.12, FastAPI, Uvicorn |
| OCR | Tesseract OCR (`pytesseract`) |
| Image Processing | OpenCV (`opencv-python-headless`), Pillow, NumPy |
| PDF Processing | PyMuPDF (`pymupdf`) |
| Database | SQLite |

---

## Prerequisites

1. **Python 3.10+**
2. **Node.js 18+**
3. **Tesseract OCR** binary installed and available on `PATH` (or in `C:\Program Files\Tesseract-OCR\tesseract.exe`, `%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe`, or via `TESSERACT_CMD`).

---

## Running Locally

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```powershell
cd backend
pytest -v
```

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` requests to `http://127.0.0.1:8000`.

---

## API Overview

| Method & Endpoint | Description |
| --- | --- |
| `GET /api/health` | Backend & Tesseract OCR availability check |
| `POST /api/documents/upload` | Upload JPG, PNG, or PDF and run OCR |
| `POST /api/documents/blank` | Create a blank white single-page document |
| `GET /api/documents` | List recent documents |
| `GET /api/documents/{doc_id}` | Get document pages and text regions |
| `DELETE /api/documents/{doc_id}` | Delete document and stored files |
| `POST /api/documents/{doc_id}/pages/{page}/rotate` | Rotate page 90° / -90° / 180° |
| `POST /api/documents/{doc_id}/pages/{page}/ocr` | Re-run OCR on a page |
| `GET /api/documents/{doc_id}/pages/{page}/preview` | Render OpenCV-inpainted + Pillow preview |
| `POST /api/documents/{doc_id}/regions` | Add a custom text region |
| `PATCH /api/documents/{doc_id}/regions/{region_id}` | Update text or formatting |
| `DELETE /api/documents/{doc_id}/regions/{region_id}` | Delete a text region |
| `POST /api/documents/{doc_id}/export` | Export as `png`, `jpg`, or `pdf` |
