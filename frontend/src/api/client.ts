import type {
  DocumentData,
  DocumentSummary,
  ExportFormat,
  HealthStatus,
  TextRegion,
} from "../types";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = data.detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch("/api/health");
  return handleResponse<HealthStatus>(res);
}

export async function listDocuments(): Promise<DocumentSummary[]> {
  const res = await fetch("/api/documents");
  return handleResponse<DocumentSummary[]>(res);
}

export async function getDocument(docId: string): Promise<DocumentData> {
  const res = await fetch(`/api/documents/${docId}`);
  return handleResponse<DocumentData>(res);
}

export async function uploadDocument(file: File): Promise<DocumentData> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/documents/upload", {
    method: "POST",
    body: formData,
  });
  return handleResponse<DocumentData>(res);
}

export async function createBlankDocument(): Promise<DocumentData> {
  const res = await fetch("/api/documents/blank", { method: "POST" });
  return handleResponse<DocumentData>(res);
}

export async function rotatePage(
  docId: string,
  pageNumber: number,
  angle: 90 | -90 | 180 | 270
): Promise<DocumentData> {
  const res = await fetch(`/api/documents/${docId}/pages/${pageNumber}/rotate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ angle }),
  });
  return handleResponse<DocumentData>(res);
}

export async function deleteDocument(docId: string): Promise<void> {
  const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
  await handleResponse<{ deleted: boolean }>(res);
}

export async function rerunPageOcr(
  docId: string,
  pageNumber: number
): Promise<TextRegion[]> {
  const res = await fetch(`/api/documents/${docId}/pages/${pageNumber}/ocr`, {
    method: "POST",
  });
  return handleResponse<TextRegion[]>(res);
}

export async function createRegion(
  docId: string,
  payload: Omit<TextRegion, "id" | "document_id">
): Promise<TextRegion> {
  const res = await fetch(`/api/documents/${docId}/regions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse<TextRegion>(res);
}

export async function updateRegion(
  docId: string,
  regionId: string,
  updates: Partial<
    Pick<
      TextRegion,
      | "x"
      | "y"
      | "width"
      | "height"
      | "edited_text"
      | "font_size"
      | "font_family"
      | "font_weight"
      | "color"
      | "align"
      | "is_deleted"
    >
  >
): Promise<TextRegion> {
  const res = await fetch(`/api/documents/${docId}/regions/${regionId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates),
  });
  return handleResponse<TextRegion>(res);
}

export async function deleteRegion(
  docId: string,
  regionId: string
): Promise<void> {
  const res = await fetch(`/api/documents/${docId}/regions/${regionId}`, {
    method: "DELETE",
  });
  await handleResponse<{ deleted: boolean }>(res);
}

export async function downloadExport(
  docId: string,
  format: ExportFormat,
  pageNumber?: number,
  searchable: boolean = true
): Promise<void> {
  const res = await fetch(`/api/documents/${docId}/export`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      format,
      page_number: format === "pdf" ? null : pageNumber ?? 1,
      searchable,
    }),
  });
  if (!res.ok) {
    let message = `Export failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = data.detail;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || `document.${format}`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
