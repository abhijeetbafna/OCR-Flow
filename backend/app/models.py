from typing import Literal, Optional
from pydantic import BaseModel, Field


FontFamily = Literal[
    "sans",
    "serif",
    "mono",
    "arial",
    "calibri",
    "verdana",
    "tahoma",
    "times",
    "georgia",
    "garamond",
    "courier",
    "consolas",
]


class TextRegionBase(BaseModel):
    page_number: int = Field(ge=1)
    x: int = Field(ge=0)
    y: int = Field(ge=0)
    width: int = Field(gt=0)
    height: int = Field(gt=0)
    original_text: str = ""
    edited_text: str = ""
    confidence: float = 0.0
    font_size: int = Field(default=16, ge=6, le=200)
    font_family: FontFamily = "sans"
    font_weight: Literal["normal", "bold"] = "normal"
    color: str = "#111827"
    bg_color: str = "#FFFFFF"
    align: Literal["left", "center", "right"] = "left"
    is_deleted: bool = False
    is_custom: bool = False


class TextRegionCreate(TextRegionBase):
    pass


class TextRegionUpdate(BaseModel):
    x: Optional[int] = Field(default=None, ge=0)
    y: Optional[int] = Field(default=None, ge=0)
    width: Optional[int] = Field(default=None, gt=0)
    height: Optional[int] = Field(default=None, gt=0)
    edited_text: Optional[str] = None
    font_size: Optional[int] = Field(default=None, ge=6, le=200)
    font_family: Optional[FontFamily] = None
    font_weight: Optional[Literal["normal", "bold"]] = None
    color: Optional[str] = None
    align: Optional[Literal["left", "center", "right"]] = None
    is_deleted: Optional[bool] = None


class TextRegionOut(TextRegionBase):
    id: str
    document_id: str


class PageOut(BaseModel):
    page_number: int
    width: int
    height: int
    image_url: str
    regions: list[TextRegionOut] = []


class DocumentOut(BaseModel):
    id: str
    filename: str
    file_type: Literal["image", "pdf"]
    page_count: int
    created_at: str
    pages: list[PageOut] = []


class DocumentSummaryOut(BaseModel):
    id: str
    filename: str
    file_type: Literal["image", "pdf"]
    page_count: int
    created_at: str


class ExportRequest(BaseModel):
    format: Literal["png", "jpg", "pdf"] = "pdf"
    page_number: Optional[int] = Field(default=None, ge=1)
    searchable: bool = True


class RotateRequest(BaseModel):
    angle: Literal[90, -90, 180, 270] = 90
