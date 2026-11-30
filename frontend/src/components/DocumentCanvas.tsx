import { useEffect, useRef, useState } from "react";
import type { DocumentPage, TextRegion } from "../types";

interface DocumentCanvasProps {
  docId: string;
  page: DocumentPage;
  zoom: number;
  selectedRegionId: string | null;
  isAddingText: boolean;
  isPreviewMode: boolean;
  previewRevision: number;
  containerRef?: React.RefObject<HTMLDivElement>;
  onSelectRegion: (regionId: string | null) => void;
  onUpdateRegionText: (regionId: string, newText: string) => void;
  onCreateRegionAt: (x: number, y: number) => void;
}

const FONT_FAMILY_CSS: Record<TextRegion["font_family"], string> = {
  sans: "Arial, Helvetica, sans-serif",
  arial: "Arial, Helvetica, sans-serif",
  calibri: "Calibri, 'Segoe UI', Arial, sans-serif",
  verdana: "Verdana, Geneva, sans-serif",
  tahoma: "Tahoma, Geneva, sans-serif",
  serif: "'Times New Roman', Georgia, serif",
  times: "'Times New Roman', Times, serif",
  georgia: "Georgia, 'Times New Roman', serif",
  garamond: "Garamond, 'Times New Roman', serif",
  mono: "'Courier New', monospace",
  courier: "'Courier New', Courier, monospace",
  consolas: "Consolas, 'Courier New', monospace",
};

export function DocumentCanvas({
  docId,
  page,
  zoom,
  selectedRegionId,
  isAddingText,
  isPreviewMode,
  previewRevision,
  containerRef,
  onSelectRegion,
  onUpdateRegionText,
  onCreateRegionAt,
}: DocumentCanvasProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState<string>("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  const commitEdit = (region: TextRegion) => {
    setEditingId(null);
    if (draftText !== region.edited_text) {
      onUpdateRegionText(region.id, draftText);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPreviewMode) return;
    if (isAddingText) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = Math.max(0, Math.round((e.clientX - rect.left) / zoom));
      const y = Math.max(0, Math.round((e.clientY - rect.top) / zoom));
      onCreateRegionAt(x, y);
      return;
    }
    onSelectRegion(null);
  };

  const imageSrc = isPreviewMode
    ? `/api/documents/${docId}/pages/${page.page_number}/preview?v=${previewRevision}`
    : `${page.image_url}?v=${previewRevision}`;

  return (
    <div
      ref={containerRef}
      className="osui-graph-paper flex flex-1 items-start justify-center overflow-auto p-8"
    >
      <div
        onClick={handleCanvasClick}
        style={{
          width: page.width * zoom,
          height: page.height * zoom,
        }}
        className={`relative shrink-0 border border-[#808080] bg-white shadow-lg ${
          isAddingText ? "cursor-crosshair" : "cursor-default"
        }`}
      >
        <img
          src={imageSrc}
          alt={`Page ${page.page_number}`}
          draggable={false}
          className="h-full w-full select-none object-contain"
        />

        {!isPreviewMode &&
          page.regions.map((region) => {
            const isSelected = region.id === selectedRegionId;
            const isEditing = region.id === editingId;
            const isModified =
              region.is_custom || region.edited_text !== region.original_text;

            if (region.is_deleted) {
              return (
                <div
                  key={region.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectRegion(region.id);
                  }}
                  style={{
                    left: region.x * zoom,
                    top: region.y * zoom,
                    width: region.width * zoom,
                    height: region.height * zoom,
                  }}
                  title="Deleted text region (click to restore)"
                  className={`absolute rounded-xs border border-dashed transition ${
                    isSelected
                      ? "border-[#d60000] bg-white/95 ring-2 ring-[#9263de]"
                      : "border-[#d60000]/70 bg-white/85 hover:border-[#d60000]"
                  }`}
                />
              );
            }

            return (
              <div
                key={region.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRegion(region.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onSelectRegion(region.id);
                  setEditingId(region.id);
                  setDraftText(region.edited_text);
                }}
                style={{
                  left: (isModified || isEditing ? region.x - 2 : region.x) * zoom,
                  top: (isModified || isEditing ? region.y - 2 : region.y) * zoom,
                  minWidth: (region.width + (isModified || isEditing ? 4 : 0)) * zoom,
                  height: (region.height + (isModified || isEditing ? 4 : 0)) * zoom,
                  backgroundColor:
                    isModified || isEditing ? region.bg_color : "transparent",
                }}
                className={`absolute flex items-center rounded-xs transition ${
                  isEditing
                    ? "z-20 ring-2 ring-[#9263de]"
                    : isSelected
                    ? "z-10 border-2 border-[#00698f] bg-[#00698f]/10 ring-2 ring-[#9263de]/40"
                    : isModified
                    ? "border border-[#00698f] hover:ring-2 hover:ring-[#00698f]/30"
                    : "border border-transparent hover:border-[#00698f]/80 hover:bg-[#00698f]/10"
                }`}
              >
                {isEditing ? (
                  <input
                    ref={inputRef}
                    type="text"
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onBlur={() => commitEdit(region)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        commitEdit(region);
                      } else if (e.key === "Escape") {
                        setEditingId(null);
                      }
                    }}
                    style={{
                      fontSize: region.font_size * zoom,
                      fontFamily: FONT_FAMILY_CSS[region.font_family],
                      fontWeight: region.font_weight,
                      color: region.color,
                      textAlign: region.align,
                    }}
                    className="h-full w-full bg-transparent px-0.5 leading-none outline-none"
                  />
                ) : (
                  (isModified || region.is_custom) && (
                    <span
                      style={{
                        fontSize: region.font_size * zoom,
                        fontFamily: FONT_FAMILY_CSS[region.font_family],
                        fontWeight: region.font_weight,
                        color: region.color,
                        textAlign: region.align,
                      }}
                      className="w-full whitespace-nowrap px-0.5 leading-none select-none"
                    >
                      {region.edited_text}
                    </span>
                  )
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}
