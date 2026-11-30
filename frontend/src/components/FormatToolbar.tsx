import { useEffect, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { FontFamily, TextAlign, TextRegion } from "../types";

interface FormatToolbarProps {
  region: TextRegion | null;
  onChange: (
    regionId: string,
    updates: Partial<
      Pick<
        TextRegion,
        | "edited_text"
        | "font_size"
        | "font_family"
        | "font_weight"
        | "color"
        | "align"
        | "is_deleted"
      >
    >
  ) => void;
  onRemoveCustom: (regionId: string) => void;
}

export function FormatToolbar({
  region,
  onChange,
  onRemoveCustom,
}: FormatToolbarProps) {
  const [fontSizeText, setFontSizeText] = useState<string>(
    region ? String(region.font_size) : "16"
  );

  useEffect(() => {
    if (region) {
      setFontSizeText(String(region.font_size));
    }
  }, [region?.id, region?.font_size]);

  if (!region) {
    return (
      <aside className="flex w-72 shrink-0 flex-col border-l border-[#d3d3d3] bg-[#f5f5f5] p-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#313131]">
          Text Inspector
        </h2>
        <div className="mt-4 rounded border border-[#d3d3d3] bg-white p-4 text-xs leading-relaxed text-[#636363]">
          Click any text region on the document to select it, or{" "}
          <span className="font-bold text-[#313131]">double-click</span> to edit
          text directly in place.
        </div>
      </aside>
    );
  }

  return (
    <aside className="flex w-72 shrink-0 flex-col gap-4 border-l border-[#d3d3d3] bg-[#f5f5f5] p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#313131]">
          Text Inspector
        </h2>
        {!region.is_custom && (
          <span className="rounded bg-[#00698f]/15 px-2 py-0.5 text-[10px] font-bold text-[#00698f]">
            OCR {Math.round(region.confidence)}%
          </span>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-bold text-[#313131]">
          Text Content
        </label>
        <textarea
          rows={3}
          value={region.edited_text}
          disabled={region.is_deleted}
          onChange={(e) =>
            onChange(region.id, { edited_text: e.target.value })
          }
          className="au-focus w-full rounded border-2 border-[#808080] bg-white px-2.5 py-2 text-xs text-[#313131] disabled:bg-[#ebebeb] disabled:opacity-60"
        />
        {!region.is_custom &&
          region.edited_text !== region.original_text &&
          !region.is_deleted && (
            <button
              type="button"
              onClick={() =>
                onChange(region.id, { edited_text: region.original_text })
              }
              className="au-focus mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#00698f] underline-offset-2 hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              Reset to original ({region.original_text})
            </button>
          )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-xs font-bold text-[#313131]">
            Font Family
          </label>
          <select
            value={region.font_family}
            onChange={(e) =>
              onChange(region.id, {
                font_family: e.target.value as FontFamily,
              })
            }
            className="au-focus w-full rounded border-2 border-[#808080] bg-white px-2 py-1.5 text-xs text-[#313131]"
          >
            <optgroup label="Generic">
              <option value="sans">Sans-serif</option>
              <option value="serif">Serif</option>
              <option value="mono">Monospace</option>
            </optgroup>
            <optgroup label="Sans-serif">
              <option value="arial">Arial</option>
              <option value="calibri">Calibri</option>
              <option value="verdana">Verdana</option>
              <option value="tahoma">Tahoma</option>
            </optgroup>
            <optgroup label="Serif">
              <option value="times">Times New Roman</option>
              <option value="georgia">Georgia</option>
              <option value="garamond">Garamond</option>
            </optgroup>
            <optgroup label="Monospace">
              <option value="courier">Courier New</option>
              <option value="consolas">Consolas</option>
            </optgroup>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#313131]">
            Font Size (px)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={fontSizeText}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^0-9]/g, "");
              setFontSizeText(raw);
              const parsed = Number(raw);
              if (raw !== "" && parsed >= 6 && parsed <= 200) {
                onChange(region.id, { font_size: parsed });
              }
            }}
            onBlur={() => {
              const parsed = Number(fontSizeText);
              const clamped = Math.max(6, Math.min(200, parsed || region.font_size));
              setFontSizeText(String(clamped));
              if (clamped !== region.font_size) {
                onChange(region.id, { font_size: clamped });
              }
            }}
            className="au-focus w-full rounded border-2 border-[#808080] bg-white px-2 py-1.5 text-xs text-[#313131]"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-xs font-bold text-[#313131]">
            Text Color
          </label>
          <div className="flex items-center gap-2 rounded border-2 border-[#808080] bg-white px-2 py-1">
            <input
              type="color"
              value={region.color}
              onChange={(e) => onChange(region.id, { color: e.target.value })}
              className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
            />
            <span className="font-mono text-[11px] text-[#313131]">
              {region.color}
            </span>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-[#313131]">
            Weight
          </label>
          <button
            type="button"
            onClick={() =>
              onChange(region.id, {
                font_weight:
                  region.font_weight === "bold" ? "normal" : "bold",
              })
            }
            className={`au-focus flex w-full items-center justify-center gap-1.5 rounded border-2 px-2 py-1.5 text-xs font-semibold transition ${
              region.font_weight === "bold"
                ? "border-[#00698f] bg-[#00698f] text-white"
                : "border-[#808080] bg-white text-[#313131] hover:bg-[#ebebeb]"
            }`}
          >
            <Bold className="h-3.5 w-3.5" />
            <span>Bold</span>
          </button>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold text-[#313131]">
          Alignment
        </label>
        <div className="grid grid-cols-3 gap-1 rounded border-2 border-[#808080] bg-white p-1">
          {(["left", "center", "right"] as TextAlign[]).map((align) => {
            const Icon =
              align === "left"
                ? AlignLeft
                : align === "center"
                ? AlignCenter
                : AlignRight;
            const active = region.align === align;
            return (
              <button
                key={align}
                type="button"
                onClick={() => onChange(region.id, { align })}
                className={`au-focus flex items-center justify-center rounded py-1.5 transition ${
                  active
                    ? "bg-[#00698f] text-white"
                    : "text-[#636363] hover:bg-[#f5f5f5] hover:text-[#313131]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-auto border-t border-[#d3d3d3] pt-3">
        {region.is_custom ? (
          <button
            type="button"
            onClick={() => onRemoveCustom(region.id)}
            className="au-focus flex w-full items-center justify-center gap-1.5 rounded border-2 border-[#d60000] bg-white px-3 py-2 text-xs font-semibold text-[#d60000] transition hover:bg-[#d60000] hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Added Text</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() =>
              onChange(region.id, { is_deleted: !region.is_deleted })
            }
            className={`au-focus flex w-full items-center justify-center gap-1.5 rounded border-2 px-3 py-2 text-xs font-semibold transition ${
              region.is_deleted
                ? "border-[#007c00] bg-[#007c00] text-white hover:opacity-90"
                : "border-[#d60000] bg-white text-[#d60000] hover:bg-[#d60000] hover:text-white"
            }`}
          >
            {region.is_deleted ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore Original Region</span>
              </>
            ) : (
              <>
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove Text (Inpaint)</span>
              </>
            )}
          </button>
        )}
      </div>
    </aside>
  );
}
