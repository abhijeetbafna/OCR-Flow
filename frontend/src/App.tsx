import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileUp, Loader2 } from "lucide-react";
import {
  createBlankDocument,
  createRegion,
  deleteDocument,
  deleteRegion,
  downloadExport,
  fetchHealth,
  getDocument,
  listDocuments,
  rerunPageOcr,
  rotatePage,
  updateRegion,
  uploadDocument,
} from "./api/client";
import { DocumentCanvas } from "./components/DocumentCanvas";
import { ExportModal } from "./components/ExportModal";
import { FormatToolbar } from "./components/FormatToolbar";
import { Header } from "./components/Header";
import { LandingPage } from "./components/LandingPage";
import { PageSidebar } from "./components/PageSidebar";
import { WorkflowStepper, type FlowStep } from "./components/WorkflowStepper";
import type {
  DocumentData,
  DocumentSummary,
  ExportFormat,
  TextRegion,
} from "./types";

interface HistoryAction {
  regionId: string;
  prev: Partial<TextRegion>;
  next: Partial<TextRegion>;
}

export default function App() {
  const [view, setView] = useState<"landing" | "editor">("landing");
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [activeDoc, setActiveDoc] = useState<DocumentData | null>(null);
  const [activePage, setActivePage] = useState<number>(1);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [isAddingText, setIsAddingText] = useState<boolean>(false);
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(false);
  const [previewRevision, setPreviewRevision] = useState<number>(0);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const [hasExported, setHasExported] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [tesseractMissing, setTesseractMissing] = useState<boolean>(false);

  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [undoStack, setUndoStack] = useState<HistoryAction[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryAction[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);

  const refreshDocuments = useCallback(async () => {
    try {
      const list = await listDocuments();
      setDocuments(list);
    } catch {
      // Backend might not be running yet
    }
  }, []);

  useEffect(() => {
    fetchHealth()
      .then((h) => setTesseractMissing(!h.tesseract_available))
      .catch(() => {});
    refreshDocuments();
  }, [refreshDocuments]);

  const currentPage =
    activeDoc?.pages.find((p) => p.page_number === activePage) ?? null;

  const selectedRegion =
    currentPage?.regions.find((r) => r.id === selectedRegionId) ?? null;

  const computeFlowStep = (): FlowStep => {
    if (!activeDoc) return 1;
    if (hasExported) return 5;
    if (isPreviewMode) return 4;
    const hasEdits = activeDoc.pages.some((p) =>
      p.regions.some(
        (r) => r.is_deleted || r.is_custom || r.edited_text !== r.original_text
      )
    );
    if (hasEdits || selectedRegionId) return 3;
    return 2;
  };

  const handleUploadFile = async (file: File) => {
    setError(null);
    setStatusBanner(null);
    setHasExported(false);
    setView("editor");
    setIsBusy(true);
    try {
      const doc = await uploadDocument(file);
      setActiveDoc(doc);
      setActivePage(1);
      setSelectedRegionId(null);
      setIsPreviewMode(false);
      setUndoStack([]);
      setRedoStack([]);
      setStatusBanner(
        `Uploaded "${doc.filename}" (${doc.page_count} page${
          doc.page_count === 1 ? "" : "s"
        }). Click any text block to edit in place.`
      );
      await refreshDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsBusy(false);
    }
  };

  const handleSelectDocument = async (docId: string) => {
    setError(null);
    setStatusBanner(null);
    setHasExported(false);
    setView("editor");
    setIsBusy(true);
    try {
      const doc = await getDocument(docId);
      setActiveDoc(doc);
      setActivePage(1);
      setSelectedRegionId(null);
      setIsPreviewMode(false);
      setUndoStack([]);
      setRedoStack([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load document");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    try {
      await deleteDocument(docId);
      if (activeDoc?.id === docId) {
        setActiveDoc(null);
        setSelectedRegionId(null);
      }
      await refreshDocuments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete document"
      );
    }
  };

  const applyRegionPatchLocal = (
    regionId: string,
    updates: Partial<TextRegion>
  ) => {
    setActiveDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.page_number === activePage
            ? {
                ...p,
                regions: p.regions.map((r) =>
                  r.id === regionId ? { ...r, ...updates } : r
                ),
              }
            : p
        ),
      };
    });
  };

  const handleUpdateRegion = async (
    regionId: string,
    updates: Partial<TextRegion>,
    recordHistory = true
  ) => {
    if (!activeDoc || !currentPage) return;
    const existing = currentPage.regions.find((r) => r.id === regionId);
    if (!existing) return;

    if (recordHistory) {
      const prevSnapshot: Partial<TextRegion> = {};
      (Object.keys(updates) as (keyof TextRegion)[]).forEach((k) => {
        (prevSnapshot as Record<string, unknown>)[k] = existing[k];
      });
      setUndoStack((s) => [
        ...s,
        { regionId, prev: prevSnapshot, next: updates },
      ]);
      setRedoStack([]);
    }

    applyRegionPatchLocal(regionId, updates);
    try {
      await updateRegion(activeDoc.id, regionId, updates);
      setPreviewRevision((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save change");
    }
  };

  const handleUndo = async () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, last]);
    await handleUpdateRegion(last.regionId, last.prev, false);
  };

  const handleRedo = async () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, next]);
    await handleUpdateRegion(next.regionId, next.next, false);
  };

  const handleCreateRegionAt = async (x: number, y: number) => {
    if (!activeDoc) return;
    setIsAddingText(false);
    try {
      const created = await createRegion(activeDoc.id, {
        page_number: activePage,
        x,
        y,
        width: 180,
        height: 28,
        original_text: "",
        edited_text: "New Text",
        confidence: 100,
        font_size: 18,
        font_family: "sans",
        font_weight: "normal",
        color: "#313131",
        bg_color: "#FFFFFF",
        align: "left",
        is_deleted: false,
        is_custom: true,
      });
      setActiveDoc((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          pages: prev.pages.map((p) =>
            p.page_number === activePage
              ? { ...p, regions: [...p.regions, created] }
              : p
          ),
        };
      });
      setSelectedRegionId(created.id);
      setPreviewRevision((v) => v + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add text region"
      );
    }
  };

  const handleRemoveCustomRegion = async (regionId: string) => {
    if (!activeDoc) return;
    try {
      await deleteRegion(activeDoc.id, regionId);
      setActiveDoc((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          pages: prev.pages.map((p) =>
            p.page_number === activePage
              ? { ...p, regions: p.regions.filter((r) => r.id !== regionId) }
              : p
          ),
        };
      });
      setSelectedRegionId(null);
      setPreviewRevision((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete region");
    }
  };

  const handleRerunOcr = async () => {
    if (!activeDoc) return;
    setError(null);
    setIsBusy(true);
    try {
      const regions = await rerunPageOcr(activeDoc.id, activePage);
      setActiveDoc((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          pages: prev.pages.map((p) =>
            p.page_number === activePage ? { ...p, regions } : p
          ),
        };
      });
      setSelectedRegionId(null);
      setStatusBanner(
        `Detected ${regions.length} text block${
          regions.length === 1 ? "" : "s"
        } on Page ${activePage}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR failed");
    } finally {
      setIsBusy(false);
    }
  };

  const handleExport = async (format: ExportFormat, searchable: boolean) => {
    if (!activeDoc) return;
    setError(null);
    try {
      await downloadExport(activeDoc.id, format, activePage, searchable);
      setHasExported(true);
      setStatusBanner(
        `Exported "${activeDoc.filename}" as ${format.toUpperCase()}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  };

  const handleNewDocument = () => {
    setActiveDoc(null);
    setSelectedRegionId(null);
    setIsPreviewMode(false);
    setIsAddingText(false);
    setHasExported(false);
    setStatusBanner(null);
    setError(null);
    setUndoStack([]);
    setRedoStack([]);
  };

  const handleCreateBlank = async () => {
    setError(null);
    setIsBusy(true);
    try {
      const doc = await createBlankDocument();
      setActiveDoc(doc);
      setActivePage(1);
      setSelectedRegionId(null);
      setIsPreviewMode(false);
      setIsAddingText(true);
      setStatusBanner(
        "Created blank document. Click anywhere on the page to add text."
      );
      await refreshDocuments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create blank document"
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleRotate = async (angle: -90 | 90) => {
    if (!activeDoc) return;
    setError(null);
    setIsBusy(true);
    try {
      const updated = await rotatePage(activeDoc.id, activePage, angle);
      setActiveDoc(updated);
      setSelectedRegionId(null);
      setPreviewRevision((v) => v + 1);
      setStatusBanner(
        `Rotated Page ${activePage} ${angle === 90 ? "90° clockwise" : "90° counter-clockwise"}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rotate page");
    } finally {
      setIsBusy(false);
    }
  };

  const handleFitWidth = () => {
    if (!currentPage || !canvasContainerRef.current) return;
    const available = Math.max(200, canvasContainerRef.current.clientWidth - 64);
    const nextZoom = Math.max(
      0.25,
      Math.min(2.5, +(available / currentPage.width).toFixed(2))
    );
    setZoom(nextZoom);
  };

  if (view === "landing") {
    return (
      <LandingPage
        documents={documents}
        onUploadFile={handleUploadFile}
        onOpenEditor={() => setView("editor")}
        onSelectDocument={handleSelectDocument}
      />
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-[#313131]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUploadFile(file);
          e.target.value = "";
        }}
      />

      <Header
        filename={activeDoc?.filename ?? null}
        zoom={zoom}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
        onBackToHome={() => setView("landing")}
        onNewDocument={handleNewDocument}
        onZoomChange={setZoom}
        onFitWidth={handleFitWidth}
        onRotate={handleRotate}
        onUploadClick={() => fileInputRef.current?.click()}
        onOpenExport={() => setIsExportOpen(true)}
        onRerunOcr={handleRerunOcr}
        isAddingText={isAddingText}
        onToggleAddText={() => setIsAddingText((v) => !v)}
        isPreviewMode={isPreviewMode}
        onTogglePreview={() => {
          setPreviewRevision((v) => v + 1);
          setIsPreviewMode((v) => !v);
        }}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        isBusy={isBusy}
      />

      <WorkflowStepper currentStep={computeFlowStep()} />

      {tesseractMissing && (
        <div className="flex items-center gap-2 border-b border-[#f69900]/40 bg-[#f69900]/15 px-4 py-2 text-xs font-medium text-[#313131]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#f69900]" />
          <span>
            Tesseract OCR binary was not detected. Automatic text detection is
            unavailable until Tesseract is installed, but you can still use{" "}
            <strong>Add Text</strong>, <strong>Preview</strong>, and{" "}
            <strong>Export</strong>.
          </span>
        </div>
      )}

      {statusBanner && (
        <div className="flex items-center justify-between border-b border-[#007c00]/30 bg-[#007c00]/10 px-4 py-2 text-xs font-medium text-[#007c00]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {statusBanner}
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between border-b border-[#d60000]/30 bg-[#d60000]/10 px-4 py-2 text-xs font-medium text-[#d60000]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {isSidebarOpen && (
          <PageSidebar
            documents={documents}
            activeDocId={activeDoc?.id ?? null}
            pages={activeDoc?.pages ?? []}
            activePage={activePage}
            imageRevision={previewRevision}
            onSelectPage={(p) => {
              setActivePage(p);
              setSelectedRegionId(null);
            }}
            onSelectDocument={handleSelectDocument}
            onDeleteDocument={handleDeleteDocument}
          />
        )}

        {isBusy ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[#f5f5f5] text-[#636363]">
            <Loader2 className="h-8 w-8 animate-spin text-[#00698f]" />
            <span className="text-sm font-medium">Processing document...</span>
          </div>
        ) : currentPage && activeDoc ? (
          <DocumentCanvas
            docId={activeDoc.id}
            page={currentPage}
            zoom={zoom}
            selectedRegionId={selectedRegionId}
            isAddingText={isAddingText}
            isPreviewMode={isPreviewMode}
            previewRevision={previewRevision}
            containerRef={canvasContainerRef}
            onSelectRegion={setSelectedRegionId}
            onUpdateRegionText={(id, text) =>
              handleUpdateRegion(id, { edited_text: text })
            }
            onMoveRegion={(id, x, y) => handleUpdateRegion(id, { x, y })}
            onCreateRegionAt={handleCreateRegionAt}
          />
        ) : (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) handleUploadFile(file);
            }}
            className="osui-graph-paper flex flex-1 flex-col items-center justify-center p-8"
          >
            <div className="flex max-w-md flex-col items-center rounded-lg border-2 border-dashed border-[#808080] bg-white p-10 text-center shadow-sm">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-lg bg-[#00698f]/10 text-[#00698f]">
                <FileUp className="h-7 w-7" />
              </div>
              <h1 className="text-lg font-bold text-[#313131]">
                Upload an Image or Scanned PDF
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-[#636363]">
                Drag and drop a JPG, PNG, or PDF here, or start with a blank
                page to add text from scratch.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="au-focus rounded bg-[#00698f] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#004f6b]"
                >
                  Choose File
                </button>
                <button
                  type="button"
                  onClick={handleCreateBlank}
                  className="au-focus rounded border-2 border-[#00698f] bg-white px-4 py-2 text-xs font-semibold text-[#00698f] transition hover:bg-[#00698f]/10"
                >
                  New Blank Page
                </button>
              </div>
            </div>
          </div>
        )}

        {activeDoc && (
          <FormatToolbar
            region={selectedRegion}
            onChange={(id, updates) => handleUpdateRegion(id, updates)}
            onRemoveCustom={handleRemoveCustomRegion}
          />
        )}
      </div>

      {activeDoc && (
        <ExportModal
          isOpen={isExportOpen}
          pageCount={activeDoc.page_count}
          activePage={activePage}
          onClose={() => setIsExportOpen(false)}
          onExport={handleExport}
        />
      )}
    </div>
  );
}
