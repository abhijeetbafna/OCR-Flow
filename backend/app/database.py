import sqlite3
from contextlib import contextmanager
from typing import Any, Iterator

from app.config import DB_PATH


def init_db() -> None:
    """Initialize SQLite tables for documents, pages, and editable text regions."""
    with get_connection() as conn:
        conn.executescript(
            """
            PRAGMA foreign_keys = ON;

            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                file_type TEXT NOT NULL,
                source_path TEXT NOT NULL,
                page_count INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                image_path TEXT NOT NULL,
                width INTEGER NOT NULL,
                height INTEGER NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
                UNIQUE (document_id, page_number)
            );

            CREATE TABLE IF NOT EXISTS text_regions (
                id TEXT PRIMARY KEY,
                document_id TEXT NOT NULL,
                page_number INTEGER NOT NULL,
                x INTEGER NOT NULL,
                y INTEGER NOT NULL,
                width INTEGER NOT NULL,
                height INTEGER NOT NULL,
                original_text TEXT NOT NULL,
                edited_text TEXT NOT NULL,
                confidence REAL NOT NULL DEFAULT 0.0,
                font_size INTEGER NOT NULL DEFAULT 16,
                font_family TEXT NOT NULL DEFAULT 'sans',
                font_weight TEXT NOT NULL DEFAULT 'normal',
                color TEXT NOT NULL DEFAULT '#111827',
                bg_color TEXT NOT NULL DEFAULT '#FFFFFF',
                align TEXT NOT NULL DEFAULT 'left',
                is_deleted INTEGER NOT NULL DEFAULT 0,
                is_custom INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
            );
            """
        )


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a SQLite connection with row factory and foreign keys enabled."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def row_to_region(row: sqlite3.Row) -> dict[str, Any]:
    """Convert a SQLite text_regions row into an API-compatible dictionary."""
    return {
        "id": row["id"],
        "document_id": row["document_id"],
        "page_number": row["page_number"],
        "x": row["x"],
        "y": row["y"],
        "width": row["width"],
        "height": row["height"],
        "original_text": row["original_text"],
        "edited_text": row["edited_text"],
        "confidence": row["confidence"],
        "font_size": row["font_size"],
        "font_family": row["font_family"],
        "font_weight": row["font_weight"],
        "color": row["color"],
        "bg_color": row["bg_color"],
        "align": row["align"],
        "is_deleted": bool(row["is_deleted"]),
        "is_custom": bool(row["is_custom"]),
    }
