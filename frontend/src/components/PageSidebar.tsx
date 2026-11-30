import { Trash2 } from "lucide-react";
import type { DocumentPage, DocumentSummary } from "../types";

interface PageSidebarProps {
  documents: DocumentSummary[];
  activeDocId: string | null;
  pages: DocumentPage[];
  activePage: number;
  imageRevision?: number;
  onSelectPage: (pageNumber: number) => void;
  onSelectDocument: (docId: string) => void;
  onDeleteDocument: (docId: string) => void;
}

export function PageSidebar({
  documents,
  activeDocId,
  pages,
  activePage,
  imageRevision = 0,
  onSelectPage,
  onSelectDocument,
  onDeleteDocument,
}: PageSidebarProps) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-[#d3d3d3] bg-[#f5f5f5]">
      {pages.length > 0 && (
        <div className="border-b border-[#d3d3d3] p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#313131]">
              Pages ({pages.length})
            </span>
          </div>
          <div className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
            {pages.map((page) => {
              const isSelected = page.page_number === activePage;
              const editedCount = page.regions.filter(
                (r) =>
                  r.is_deleted || r.is_custom || r.edited_text !== r.original_text
              ).length;

              return (
                <button
                  key={page.page_number}
                  type="button"
                  onClick={() => onSelectPage(page.page_number)}
                  className={`au-focus group flex items-center gap-2.5 rounded border p-2 text-left transition ${
                    isSelected
                      ? "border-[#00698f] bg-white ring-2 ring-[#00698f]/20"
                      : "border-[#d3d3d3] bg-white/80 hover:border-[#808080]"
                  }`}
                >
                  <img
                    src={`${page.image_url}?v=${imageRevision}`}
                    alt={`Page ${page.page_number}`}
                    className="h-14 w-11 shrink-0 rounded border border-[#d3d3d3] bg-white object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#313131]">
                      Page {page.page_number}
                    </div>
                    <div className="text-[11px] text-[#636363]">
                      {page.regions.length} text blocks
                    </div>
                    {editedCount > 0 && (
                      <div className="text-[11px] font-semibold text-[#00698f]">
                        {editedCount} modified
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col p-4">
        <span className="mb-2 text-xs font-bold uppercase tracking-wider text-[#313131]">
          Recent Documents
        </span>
        <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
          {documents.length === 0 ? (
            <p className="text-xs text-[#636363]">No documents uploaded yet.</p>
          ) : (
            documents.map((doc) => {
              const active = doc.id === activeDocId;
              return (
                <div
                  key={doc.id}
                  className={`group flex items-center justify-between rounded border px-2.5 py-2 text-xs transition ${
                    active
                      ? "border-[#00698f] bg-white font-semibold text-[#00698f]"
                      : "border-transparent bg-white/60 text-[#313131] hover:border-[#d3d3d3] hover:bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectDocument(doc.id)}
                    className="au-focus min-w-0 flex-1 text-left"
                  >
                    <div className="truncate font-semibold">{doc.filename}</div>
                    <div className="text-[10px] text-[#636363]">
                      {doc.file_type.toUpperCase()} &bull; {doc.page_count} page
                      {doc.page_count === 1 ? "" : "s"}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDocument(doc.id)}
                    title="Delete document"
                    className="au-focus ml-2 rounded p-1 text-[#636363] opacity-0 transition hover:bg-[#ebebeb] hover:text-[#d60000] group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
