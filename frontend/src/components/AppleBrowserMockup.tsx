import { useState } from "react";
import { Lock, RotateCw, ScanText } from "lucide-react";

/**
 * Opensource UI (opensourceui.in) Apple Browser Mockup component
 * framing an interactive before/after OCR-Flow document editing demo.
 */
export function AppleBrowserMockup() {
  const [editedAmount, setEditedAmount] = useState("$1,480.00");
  const [showReconstructed, setShowReconstructed] = useState(true);

  return (
    <div className="overflow-hidden rounded-xl border border-[#d3d3d3] bg-white shadow-xl">
      {/* Apple Browser Chrome */}
      <div className="flex items-center justify-between border-b border-[#d3d3d3] bg-[#f5f5f5] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
        </div>

        <div className="flex max-w-xs flex-1 items-center justify-center gap-1.5 rounded-md border border-[#d3d3d3] bg-white px-3 py-1 text-xs text-[#636363]">
          <Lock className="h-3 w-3 text-[#007c00]" />
          <span className="truncate font-mono">localhost:5173/editor</span>
        </div>

        <button
          type="button"
          onClick={() => setShowReconstructed((v) => !v)}
          className="au-focus inline-flex items-center gap-1 rounded border border-[#00698f] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#00698f] transition hover:bg-[#00698f] hover:text-white"
        >
          <RotateCw className="h-3 w-3" />
          <span>{showReconstructed ? "Reconstructed" : "Original Scan"}</span>
        </button>
      </div>

      {/* Simulated Scanned Document Canvas */}
      <div className="osui-graph-paper p-6">
        <div className="mx-auto max-w-md rounded-lg border border-[#d3d3d3] bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between border-b border-[#ebebeb] pb-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#636363]">
                Scanned Invoice #INV-2026-041
              </div>
              <div className="mt-1 text-lg font-bold text-[#313131]">
                Bournville Logistics Pty Ltd
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded bg-[#135e70]/10 px-2 py-0.5 text-[11px] font-semibold text-[#135e70]">
              <ScanText className="h-3 w-3" />
              OCR Active
            </span>
          </div>

          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between text-[#636363]">
              <span>Document Processing Fee</span>
              <span className="font-mono text-[#313131]">$1,200.00</span>
            </div>
            <div className="flex items-center justify-between text-[#636363]">
              <span>Compliance Audit</span>
              <span className="font-mono text-[#313131]">$280.00</span>
            </div>
            <div className="flex items-center justify-between border-t border-[#ebebeb] pt-3 font-semibold text-[#313131]">
              <span>Total Amount Due</span>
              {showReconstructed ? (
                <input
                  type="text"
                  aria-label="Editable total amount"
                  value={editedAmount}
                  onChange={(e) => setEditedAmount(e.target.value)}
                  className="au-focus w-28 rounded border-2 border-[#00698f] bg-[#f5f5f5] px-2 py-0.5 text-right font-mono text-sm font-bold text-[#00698f]"
                />
              ) : (
                <span className="rounded border border-dashed border-[#808080] px-2 py-0.5 font-mono text-[#313131]">
                  $1,280.00
                </span>
              )}
            </div>
          </div>

          <p className="mt-4 text-[11px] text-[#636363]">
            Try typing in the highlighted field above — OCR-Flow inpaints the
            original scan and renders your replacement text in place.
          </p>
        </div>
      </div>
    </div>
  );
}
