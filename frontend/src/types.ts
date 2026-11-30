export type FontFamily =
  | "sans"
  | "serif"
  | "mono"
  | "arial"
  | "calibri"
  | "verdana"
  | "tahoma"
  | "times"
  | "georgia"
  | "garamond"
  | "courier"
  | "consolas";
export type FontWeight = "normal" | "bold";
export type TextAlign = "left" | "center" | "right";
export type ExportFormat = "png" | "jpg" | "pdf";

export interface TextRegion {
  id: string;
  document_id: string;
  page_number: number;
  x: number;
  y: number;
  width: number;
  height: number;
  original_text: string;
  edited_text: string;
  confidence: number;
  font_size: number;
  font_family: FontFamily;
  font_weight: FontWeight;
  color: string;
  bg_color: string;
  align: TextAlign;
  is_deleted: boolean;
  is_custom: boolean;
}

export interface DocumentPage {
  page_number: number;
  width: number;
  height: number;
  image_url: string;
  regions: TextRegion[];
}

export interface DocumentData {
  id: string;
  filename: string;
  file_type: "image" | "pdf";
  page_count: number;
  created_at: string;
  pages: DocumentPage[];
}

export interface DocumentSummary {
  id: string;
  filename: string;
  file_type: "image" | "pdf";
  page_count: number;
  created_at: string;
}

export interface HealthStatus {
  status: string;
  tesseract_available: boolean;
}
