import { useRef, useState } from "react";
import {
  ArrowRight,
  Download,
  FileText,
  FileUp,
  Layers,
  MousePointerClick,
  ScanText,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { AppleBrowserMockup } from "./AppleBrowserMockup";
import type { DocumentSummary } from "../types";

interface LandingPageProps {
  documents: DocumentSummary[];
  onUploadFile: (file: File) => Promise<void>;
  onOpenEditor: () => void;
  onSelectDocument: (docId: string) => Promise<void>;
}

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Upload Document",
    description: "Drop a JPG, PNG, or multi-page scanned PDF.",
    icon: FileUp,
  },
  {
    step: "02",
    title: "OCR Extraction",
    description: "Tesseract detects text lines, coordinates, and ink colors.",
    icon: ScanText,
  },
  {
    step: "03",
    title: "Edit In Place",
    description: "Click directly on the original scan to modify or add text.",
    icon: MousePointerClick,
  },
  {
    step: "04",
    title: "Inpaint & Reconstruct",
    description: "OpenCV removes old ink cleanly; Pillow renders new text.",
    icon: Wand2,
  },
  {
    step: "05",
    title: "Export Cleanly",
    description: "Download as PNG, JPG, or multi-page searchable PDF.",
    icon: Download,
  },
];

async function buildSampleInvoiceFile(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 560;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#135e70";
  ctx.fillRect(0, 0, canvas.width, 84);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px Arial, sans-serif";
  ctx.fillText("BOURNVILLE CIVIC SERVICES", 48, 52);

  ctx.fillStyle = "#313131";
  ctx.font = "bold 22px Arial, sans-serif";
  ctx.fillText("Scanned Statement #INV-2026-041", 48, 145);

  ctx.fillStyle = "#636363";
  ctx.font = "18px Arial, sans-serif";
  ctx.fillText("Issued to: Meridian Engineering Group", 48, 185);
  ctx.fillText("Date: 30 November 2026", 48, 218);

  ctx.strokeStyle = "#d3d3d3";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 250);
  ctx.lineTo(752, 250);
  ctx.stroke();

  ctx.fillStyle = "#313131";
  ctx.font = "18px Arial, sans-serif";
  ctx.fillText("1. Document Digitization & Indexing", 48, 300);
  ctx.fillText("$1,200.00", 620, 300);

  ctx.fillText("2. Compliance Verification Audit", 48, 345);
  ctx.fillText("$280.00", 620, 345);

  ctx.beginPath();
  ctx.moveTo(48, 385);
  ctx.lineTo(752, 385);
  ctx.stroke();

  ctx.font = "bold 22px Arial, sans-serif";
  ctx.fillText("Total Amount Due:", 48, 435);
  ctx.fillStyle = "#00698f";
  ctx.fillText("$1,480.00", 610, 435);

  ctx.fillStyle = "#636363";
  ctx.font = "14px Arial, sans-serif";
  ctx.fillText(
    "Click any line in the editor to replace text in place.",
    48,
    505
  );

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/png")
  );
  return new File([blob], "sample_invoice.png", { type: "image/png" });
}

export function LandingPage({
  documents,
  onUploadFile,
  onOpenEditor,
  onSelectDocument,
}: LandingPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingSample, setIsLoadingSample] = useState(false);

  const handleSampleClick = async () => {
    setIsLoadingSample(true);
    try {
      const sample = await buildSampleInvoiceFile();
      await onUploadFile(sample);
    } finally {
      setIsLoadingSample(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#313131]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadFile(file);
          e.target.value = "";
        }}
      />

      {/* Main Header */}
      <header className="border-b-4 border-[#00698f] bg-[#135e70] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#135e70] shadow-sm">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight">OCR-Flow</div>
              <div className="text-xs text-white/80">
                Image &amp; Scanned PDF Text Editor
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-4">
            <a
              href="#workflow"
              className="au-focus hidden text-sm font-medium text-white/90 underline-offset-4 hover:underline sm:inline"
            >
              How it works
            </a>
            <button
              type="button"
              onClick={onOpenEditor}
              className="au-focus inline-flex items-center gap-2 rounded bg-white px-4 py-2 text-sm font-semibold text-[#00698f] transition hover:bg-[#f5f5f5]"
            >
              <span>Open Editor</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </nav>
        </div>
      </header>

      {/* Hero Section with Opensource UI Aurora + Graph Paper + Browser Mockup */}
      <section className="osui-aurora-wash border-b border-[#d3d3d3] py-14 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#00698f]/30 bg-[#00698f]/10 px-3 py-1 text-xs font-semibold text-[#00698f]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Zero Paid APIs &bull; Runs on Your Machine
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#313131] sm:text-5xl sm:leading-[1.12]">
              Edit text directly inside scanned PDFs and images.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-[#636363] sm:text-lg">
              Upload any JPG, PNG, or scanned PDF. OCR-Flow detects printed text
              regions, removes original ink with OpenCV inpainting, and renders
              your edits in place while preserving layout.
            </p>

            {/* Primary Upload Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) onUploadFile(file);
              }}
              className={`mt-8 rounded-lg border-2 border-dashed p-6 transition ${
                isDragging
                  ? "border-[#00698f] bg-[#00698f]/5"
                  : "border-[#808080] bg-[#f5f5f5]"
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-bold text-[#313131]">
                    Drop a JPG, PNG, or scanned PDF here
                  </div>
                  <div className="mt-1 text-xs text-[#636363]">
                    Multi-page PDFs supported &bull; Export to PNG, JPG, or
                    searchable PDF
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="au-focus inline-flex items-center gap-2 rounded bg-[#00698f] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#004f6b]"
                  >
                    <FileUp className="h-4 w-4" />
                    <span>Upload File</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSampleClick}
                    disabled={isLoadingSample}
                    className="au-focus inline-flex items-center gap-2 rounded border-2 border-[#00698f] bg-white px-4 py-2 text-sm font-semibold text-[#00698f] transition hover:bg-[#00698f]/10 disabled:opacity-50"
                  >
                    <span>
                      {isLoadingSample ? "Generating..." : "Try Sample Invoice"}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {documents.length > 0 && (
              <div className="mt-6">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#636363]">
                  Continue Recent Document
                </div>
                <div className="flex flex-wrap gap-2">
                  {documents.slice(0, 3).map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onSelectDocument(doc.id)}
                      className="au-focus inline-flex items-center gap-2 rounded border border-[#d3d3d3] bg-white px-3 py-1.5 text-xs font-medium text-[#313131] transition hover:border-[#00698f] hover:text-[#00698f]"
                    >
                      <Layers className="h-3.5 w-3.5 text-[#00698f]" />
                      <span>{doc.filename}</span>
                      <span className="text-[#636363]">
                        ({doc.page_count}p)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <AppleBrowserMockup />
          </div>
        </div>
      </section>

      {/* 5-Step End-to-End Workflow Section */}
      <section id="workflow" className="bg-[#f5f5f5] py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-[#313131] sm:text-3xl">
              End-to-End Document Reconstruction Pipeline
            </h2>
            <p className="mt-2 text-sm text-[#636363] sm:text-base">
              Built with React, FastAPI, Tesseract OCR, OpenCV, Pillow, and
              PyMuPDF.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex flex-col rounded-lg border border-[#d3d3d3] bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#00698f]">
                      STEP {item.step}
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded bg-[#00698f]/10 text-[#00698f]">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#313131]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#636363]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* GOLD Design System Footer */}
      <footer className="border-t-4 border-[#00698f] bg-[#135e70] py-8 text-sm text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 sm:flex-row sm:items-center">
          <div>
            <div className="font-bold">OCR-Flow</div>
            <div className="text-xs text-white/80">
              Free, open-source Image &amp; Scanned PDF Text Editor
            </div>
          </div>
          <div className="text-xs text-white/80">
            Styled with GOLD Design System &amp; Opensource UI
          </div>
        </div>
      </footer>
    </div>
  );
}
