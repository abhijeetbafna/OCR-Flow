import {
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  FilePlus,
  FilePlus2,
  FileText,
  MoveHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  ScanText,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface HeaderProps {
  filename: string | null;
  zoom: number;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  onBackToHome: () => void;
  onNewDocument: () => void;
  onZoomChange: (zoom: number) => void;
  onFitWidth: () => void;
  onRotate: (angle: -90 | 90) => void;
  onUploadClick: () => void;
  onOpenExport: () => void;
  onRerunOcr: () => void;
  isAddingText: boolean;
  onToggleAddText: () => void;
  isPreviewMode: boolean;
  onTogglePreview: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isBusy: boolean;
}

export function Header({
  filename,
  zoom,
  isSidebarOpen,
  onToggleSidebar,
  onBackToHome,
  onNewDocument,
  onZoomChange,
  onFitWidth,
  onRotate,
  onUploadClick,
  onOpenExport,
  onRerunOcr,
  isAddingText,
  onToggleAddText,
  isPreviewMode,
  onTogglePreview,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isBusy,
}: HeaderProps) {
  return (
    <header className="flex h-14 items-center justify-between border-b-4 border-[#00698f] bg-[#135e70] px-4 text-white">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="au-focus inline-flex items-center justify-center rounded bg-[#0a3b47] p-1.5 text-white transition hover:bg-black/30"
          title={isSidebarOpen ? "Hide left pane" : "Show left pane"}
        >
          {isSidebarOpen ? (
            <PanelLeftClose className="h-4 w-4" />
          ) : (
            <PanelLeftOpen className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onBackToHome}
          className="au-focus inline-flex items-center gap-1.5 rounded bg-[#0a3b47] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-black/30"
          title="Back to Landing Page"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Home</span>
        </button>

        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-white text-[#135e70]">
            <FileText className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-tight">OCR-Flow</span>
        </div>

        {filename && (
          <div className="hidden items-center border-l border-white/25 pl-3 lg:flex">
            <span className="max-w-[160px] truncate text-xs font-medium text-white/90">
              {filename}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onNewDocument}
          disabled={isBusy}
          title="Start a new document"
          className="au-focus inline-flex items-center gap-1.5 rounded bg-[#0a3b47] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-black/30 disabled:opacity-50"
        >
          <FilePlus className="h-3.5 w-3.5" />
          <span>New</span>
        </button>

        <button
          type="button"
          onClick={onUploadClick}
          disabled={isBusy}
          className="au-focus inline-flex items-center gap-1.5 rounded bg-white px-3 py-1.5 text-xs font-semibold text-[#00698f] transition hover:bg-[#f5f5f5] disabled:opacity-50"
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          <span>Upload</span>
        </button>

        {filename && (
          <>
            <div className="mx-0.5 h-5 w-px bg-white/25" />

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo || isBusy}
              title="Undo"
              className="au-focus rounded p-1.5 text-white transition hover:bg-white/15 disabled:opacity-35"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo || isBusy}
              title="Redo"
              className="au-focus rounded p-1.5 text-white transition hover:bg-white/15 disabled:opacity-35"
            >
              <Redo2 className="h-4 w-4" />
            </button>

            <div className="mx-0.5 h-5 w-px bg-white/25" />

            <button
              type="button"
              onClick={() => onRotate(-90)}
              disabled={isBusy}
              title="Rotate 90° counter-clockwise"
              className="au-focus rounded bg-[#0a3b47] p-1.5 text-white transition hover:bg-black/30 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onRotate(90)}
              disabled={isBusy}
              title="Rotate 90° clockwise"
              className="au-focus rounded bg-[#0a3b47] p-1.5 text-white transition hover:bg-black/30 disabled:opacity-40"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            <div className="mx-0.5 h-5 w-px bg-white/25" />

            <button
              type="button"
              onClick={onToggleAddText}
              disabled={isPreviewMode || isBusy}
              className={`au-focus inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                isAddingText
                  ? "bg-[#9263de] text-white"
                  : "bg-[#0a3b47] text-white hover:bg-black/30"
              }`}
              title="Click anywhere on the page to add new text"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Add Text</span>
            </button>

            <button
              type="button"
              onClick={onRerunOcr}
              disabled={isBusy}
              className="au-focus inline-flex items-center gap-1.5 rounded bg-[#0a3b47] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-black/30 disabled:opacity-50"
              title="Re-run Tesseract OCR on current page"
            >
              <ScanText className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Re-OCR</span>
            </button>

            <div className="mx-0.5 h-5 w-px bg-white/25" />

            <div className="flex items-center rounded bg-[#0a3b47] p-0.5">
              <button
                type="button"
                onClick={() =>
                  onZoomChange(Math.max(0.25, +(zoom - 0.15).toFixed(2)))
                }
                className="au-focus rounded p-1 text-white hover:bg-white/15"
                title="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[44px] text-center text-xs font-semibold text-white">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() =>
                  onZoomChange(Math.min(2.5, +(zoom + 0.15).toFixed(2)))
                }
                className="au-focus rounded p-1 text-white hover:bg-white/15"
                title="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onFitWidth}
                className="au-focus rounded p-1 text-white hover:bg-white/15"
                title="Fit to screen width"
              >
                <MoveHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onTogglePreview}
              disabled={isBusy}
              className={`au-focus inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold transition ${
                isPreviewMode
                  ? "bg-[#007c00] text-white"
                  : "bg-[#0a3b47] text-white hover:bg-black/30"
              }`}
              title="Preview reconstructed image with OpenCV inpainting"
            >
              {isPreviewMode ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {isPreviewMode ? "Back to Edit" : "Preview"}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenExport}
              disabled={isBusy}
              className="au-focus inline-flex items-center gap-1.5 rounded bg-[#00698f] px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/40 transition hover:bg-[#004f6b] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
