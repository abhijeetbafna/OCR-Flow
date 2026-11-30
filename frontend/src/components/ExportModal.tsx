import { useState } from "react";
import { Download, X } from "lucide-react";
import type { ExportFormat } from "../types";

interface ExportModalProps {
  isOpen: boolean;
  pageCount: number;
  activePage: number;
  onClose: () => void;
  onExport: (format: ExportFormat, searchable: boolean) => Promise<void>;
}

export function ExportModal({
  isOpen,
  pageCount,
  activePage,
  onClose,
  onExport,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [searchable, setSearchable] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsExporting(true);
    try {
      await onExport(format, searchable);
      onClose();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-lg border-2 border-[#313131] bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#ebebeb] pb-3">
          <h3 className="text-base font-bold text-[#313131]">
            Export Modified Document
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="au-focus rounded p-1 text-[#636363] hover:bg-[#f5f5f5] hover:text-[#313131]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-bold text-[#313131]">
              Output Format
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["pdf", "png", "jpg"] as ExportFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`au-focus rounded border-2 px-3 py-2.5 text-xs font-bold uppercase transition ${
                    format === fmt
                      ? "border-[#00698f] bg-[#00698f] text-white"
                      : "border-[#808080] bg-[#f5f5f5] text-[#313131] hover:bg-[#ebebeb]"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-[#636363]">
              {format === "pdf"
                ? `Exports all ${pageCount} page${pageCount === 1 ? "" : "s"} into a single PDF.`
                : `Exports current page (Page ${activePage}) as a reconstructed ${format.toUpperCase()} image.`}
            </p>
          </div>

          {format === "pdf" && (
            <label className="flex items-center gap-2.5 rounded border border-[#d3d3d3] bg-[#f5f5f5] p-3 text-xs text-[#313131]">
              <input
                type="checkbox"
                checked={searchable}
                onChange={(e) => setSearchable(e.target.checked)}
                className="h-4 w-4 accent-[#00698f]"
              />
              <div>
                <div className="font-bold">Embed searchable text layer</div>
                <div className="text-[11px] text-[#636363]">
                  Allows selecting and searching text in PDF viewers
                </div>
              </div>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="au-focus rounded border-2 border-[#808080] bg-white px-4 py-2 text-xs font-semibold text-[#313131] hover:bg-[#f5f5f5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isExporting}
              className="au-focus inline-flex items-center gap-1.5 rounded bg-[#00698f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004f6b] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isExporting ? "Exporting..." : "Download"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
