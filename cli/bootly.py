#!/usr/bin/env python3
"""Bootly — Agent-First Zero-Dependency CLI (Python 3.9+ stdlib).

Manages canonical `data/bootly.json`, local `uploads/`, backups, favicon fetching,
Sun-Panel migration, and SSH/SCP synchronization with atomic write safety.

Exit Codes:
  0  Success
  1  Runtime / I/O / network / SSH error
  2  CLI usage / argument error
  3  Schema / semantic validation error
  4  Resource not found
  5  Conflict (duplicate ID, non-empty group delete, etc.)
"""

from __future__ import annotations

import argparse
import base64
import contextlib
import copy
import datetime
import hashlib
import html.parser
import ipaddress
import json
import math
import mimetypes
import os
import pathlib
import re
import shlex
import shutil
import socket
import sqlite3
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from typing import Any, Dict, Iterator, List, Optional, Sequence, Tuple

__version__ = "1.0.0"

# Deterministic Exit Codes
EXIT_OK = 0
EXIT_RUNTIME = 1
EXIT_USAGE = 2
EXIT_VALIDATION = 3
EXIT_NOT_FOUND = 4
EXIT_CONFLICT = 5

MAX_BACKUPS = 30
MAX_ICON_BYTES = 2 * 1024 * 1024  # 2 MiB
MAX_SVG_GLYPH_BYTES = 8 * 1024  # 8 KiB
MAX_WALLPAPER_BYTES = 15 * 1024 * 1024  # 15 MiB
ALLOWED_IMAGE_EXTS = ("png", "jpg", "jpeg", "webp", "gif", "svg", "ico", "avif")
HTTP_TIMEOUT_SECONDS = 10
USER_AGENT = "BootlyCLI/1.0 (+https://nav.tsio.top)"

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")
SVG_GLYPH_PATH_RE = re.compile(r"^/uploads/glyphs/[a-z0-9][a-z0-9_-]{0,63}\.svg$")
HEX6_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
COLOR_RE = re.compile(
    r"^(#[0-9a-fA-F]{3}|#[0-9a-fA-F]{4}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{8}|rgba?\([^()]+\))$"
)
DATA_URI_RE = re.compile(
    r"^data:image/(?P<subtype>[a-zA-Z0-9.+-]+)(?:;[a-zA-Z0-9=._+-]+)*;base64,(?P<data>.+)$",
    re.DOTALL,
)

VALID_VIEW_MODES = ("grid", "card")
VALID_DENSITIES = ("compact", "comfortable", "spacious")
VALID_THEME_TONES = ("dark", "light", "auto")
VALID_WALLPAPER_TYPES = ("preset", "url", "upload")
VALID_ICON_TYPES = ("svg", "image", "iconify", "text")
VALID_ICON_PLATES = ("pearl", "full", "tinted", "dark-glass")

# Lumen Matrix 01 SVG Spec Allowlists (synced 1:1 with docs/ICON_SYSTEM.md)
SVG_NS = "http://www.w3.org/2000/svg"
LUMEN_SVG_ALLOWED_ELEMENTS = frozenset(
    {"svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"}
)
LUMEN_SVG_GEOMETRIC_ELEMENTS = frozenset(
    {"path", "circle", "rect", "line", "polyline", "polygon", "ellipse"}
)
LUMEN_SVG_ROOT_ATTRS = frozenset(
    {"xmlns", "viewBox", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "class"}
)
LUMEN_SVG_CHILD_ATTRS = frozenset(
    {
        "class",
        "d",
        "cx",
        "cy",
        "r",
        "rx",
        "ry",
        "x",
        "y",
        "width",
        "height",
        "x1",
        "y1",
        "x2",
        "y2",
        "points",
        "fill",
        "fill-opacity",
        "fill-rule",
        "stroke",
        "stroke-width",
        "stroke-linecap",
        "stroke-linejoin",
        "stroke-opacity",
        "stroke-dasharray",
        "stroke-dashoffset",
        "opacity",
        "transform",
        "pathLength",
    }
)
LUMEN_SVG_TONE_CLASSES = ("lm-accent", "lm-muted")
LUMEN_SVG_KINETIC_CLASSES = (
    "lm-k-spin",
    "lm-k-pulse",
    "lm-k-nudge",
    "lm-k-float",
    "lm-k-tilt",
    "lm-k-draw",
)
LUMEN_SVG_ALLOWED_CLASSES = frozenset(("lm-glyph",) + LUMEN_SVG_TONE_CLASSES + LUMEN_SVG_KINETIC_CLASSES)
LUMEN_SVG_TRANSFORM_RE = re.compile(
    r"^(\s*(translate|rotate|scale)\(\s*[-+]?\d*\.?\d+(\s*[,\s]\s*[-+]?\d*\.?\d+){0,2}\s*\))+\s*$"
)
LUMEN_SVG_UNSAFE_XML_RE = re.compile(r"<!DOCTYPE|<!ENTITY|<!\[CDATA\[", re.IGNORECASE)
LUMEN_SVG_UNSAFE_PI_RE = re.compile(r"<\?(?!xml(?:\s|$))", re.IGNORECASE)
LUMEN_SVG_FORBIDDEN_PROTOCOLS = ("javascript:", "vbscript:", "data:", "url(", "expression(")

LUMEN_SVG_SPEC_EXAMPLES: List[Dict[str, str]] = [
    {
        "id": "blog-cosmos",
        "title": "Blog / Cosmos (光溯星河 · #93a3ff / #7dd3fc)",
        "brandColor": "#93a3ff",
        "motif": "Tilted starlight orbital ring (lm-k-spin), periwinkle #93a3ff 4-point north star with fill-opacity=\"0.22\", starlight cyan #7dd3fc beacon (lm-k-pulse).",
        "svg": (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">\n'
            '  <g class="lm-k-spin">\n'
            '    <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-28 12 12)" stroke="#7dd3fc" stroke-width="1.25" class="lm-muted" />\n'
            '    <circle cx="19.5" cy="8.1" r="1.4" fill="#7dd3fc" class="lm-k-pulse" />\n'
            '    <circle cx="4.5" cy="15.9" r="1.1" fill="#93a3ff" class="lm-muted" />\n'
            '  </g>\n'
            '  <path d="M12 5.5L13.5 10.5L18.5 12L13.5 13.5L12 18.5L10.5 13.5L5.5 12L10.5 10.5Z" fill="#93a3ff" fill-opacity="0.22" stroke="#93a3ff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />\n'
            '  <circle cx="6.2" cy="6.2" r="1.1" fill="currentColor" />\n'
            '</svg>'
        ),
    },
    {
        "id": "uptime-kuma",
        "title": "Uptime Kuma (Emerald #22c55e)",
        "brandColor": "#22c55e",
        "motif": "Iconic emerald #22c55e rounded silhouette with fill-opacity=\"0.2\", ECG heartbeat trace (lm-k-draw with pathLength=\"1\"), live emerald telemetry dot (lm-k-pulse).",
        "svg": (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">\n'
            '  <circle cx="12" cy="12" r="8.5" fill="#22c55e" fill-opacity="0.2" stroke="#22c55e" stroke-width="1.5" />\n'
            '  <path d="M5.5 12H8.4L10.2 8L12.6 16.2L14.8 10.5L16.2 12H18.5" pathLength="1" stroke="#22c55e" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="lm-k-draw" />\n'
            '  <circle cx="18.5" cy="12" r="1.3" fill="#22c55e" class="lm-k-pulse" />\n'
            '</svg>'
        ),
    },
    {
        "id": "siyuan-note",
        "title": "思源笔记 (SiYuan Crimson #e0483e)",
        "brandColor": "#e0483e",
        "motif": "Authentic folded crimson-red #e0483e (fill-opacity=\"0.24\") and theme-adaptive currentColor double-peak M ribbon (lm-k-float + lm-k-pulse).",
        "svg": (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">\n'
            '  <g class="lm-k-float">\n'
            '    <path d="M3.5 9L8 4.5V14.5L3.5 19V9Z" fill="#e0483e" fill-opacity="0.24" stroke="#e0483e" stroke-width="1.5" stroke-linejoin="round" />\n'
            '    <path d="M8 4.5L12 8.5V18.5L8 14.5V4.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />\n'
            '    <path d="M12 8.5L16 4.5V14.5L12 18.5V8.5Z" fill="#e0483e" fill-opacity="0.24" stroke="#e0483e" stroke-width="1.5" stroke-linejoin="round" />\n'
            '    <path d="M16 4.5L20.5 9V19L16 14.5V4.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />\n'
            '    <circle cx="12" cy="18.5" r="1.2" fill="#e0483e" class="lm-k-pulse" />\n'
            '  </g>\n'
            '</svg>'
        ),
    },
]

WALLPAPER_PRESETS: List[Dict[str, str]] = [
    {
        "id": "observatory-slate",
        "name": "天文曜岩 · Observatory Slate",
        "tone": "dark",
        "accent": "#FF4D2E",
        "canvas": "#0A0B0E",
        "description": "Flagship dark observatory slate with crisp Braun Vermilion focal beacon.",
    },
    {
        "id": "braun-ceramic",
        "name": "博朗素瓷 · Braun Ceramic",
        "tone": "light",
        "accent": "#E63E21",
        "canvas": "#F2F1EC",
        "description": "Flagship light tactile Dieter Rams matte ceramic instrument surface.",
    },
    {
        "id": "blueprint-cobalt",
        "name": "蓝图钴石 · Blueprint Cobalt",
        "tone": "dark",
        "accent": "#66B3FF",
        "canvas": "#090D16",
        "description": "Deep architectural drafting slate with crisp cobalt telemetry.",
    },
    {
        "id": "phosphor-obsidian",
        "name": "琥珀碳曜 · Phosphor Obsidian",
        "tone": "dark",
        "accent": "#E5A93C",
        "canvas": "#0B0A08",
        "description": "Warm carbon oscilloscope aesthetic for low-glare night sessions.",
    },
]
VALID_WALLPAPER_PRESET_IDS = tuple(p["id"] for p in WALLPAPER_PRESETS)

LEGACY_WALLPAPER_PRESET_ALIASES: Dict[str, str] = {
    "nocturne-aurora": "observatory-slate",
    "obsidian-quiet": "observatory-slate",
    "porcelain-daylight": "braun-ceramic",
    "solstice-sand": "braun-ceramic",
    "fjord-mist": "blueprint-cobalt",
    "alpine-dusk": "phosphor-obsidian",
}


def resolve_wallpaper_preset(preset_id: str) -> Tuple[Optional[str], bool]:
    """Resolve a canonical or legacy preset ID. Returns `(canonical_id, was_legacy_alias)`."""
    if preset_id in VALID_WALLPAPER_PRESET_IDS:
        return (preset_id, False)
    if preset_id in LEGACY_WALLPAPER_PRESET_ALIASES:
        return (LEGACY_WALLPAPER_PRESET_ALIASES[preset_id], True)
    return (None, False)

SUNPANEL_GROUP_MAP: Dict[str, Tuple[str, str]] = {
    "快速链接": ("quick-links", "zap"),
    "网络/云服务": ("cloud-network", "cloud"),
    "大型导航站": ("directories", "compass"),
    "社区论坛": ("communities", "message-square"),
    "在线工具": ("online-tools", "wrench"),
    "工具项目": ("projects", "box"),
    "课程与练习": ("learning", "graduation-cap"),
    "美术设计": ("design", "palette"),
    "资源聚合": ("resources", "layers"),
    "个人兴趣": ("interests", "sparkles"),
    "信息中心": ("info-hub", "radio"),
}

DEFAULT_SEARCH_ENGINES: List[Dict[str, Any]] = [
    {
        "id": "bing",
        "title": "Bing",
        "urlTemplate": "https://www.bing.com/search?q=%s",
        "shortcut": "b",
        "icon": {"type": "iconify", "value": "simple-icons:microsoftbing", "bg": None, "plate": "tinted"},
    },
    {
        "id": "google",
        "title": "Google",
        "urlTemplate": "https://www.google.com/search?q=%s",
        "shortcut": "g",
        "icon": {"type": "iconify", "value": "devicon:google", "bg": None, "plate": "tinted"},
    },
    {
        "id": "github",
        "title": "GitHub",
        "urlTemplate": "https://github.com/search?q=%s",
        "shortcut": "gh",
        "icon": {"type": "iconify", "value": "simple-icons:github", "bg": None, "plate": "tinted"},
    },
    {
        "id": "duckduckgo",
        "title": "DuckDuckGo",
        "urlTemplate": "https://duckduckgo.com/?q=%s",
        "shortcut": "ddg",
        "icon": {"type": "iconify", "value": "simple-icons:duckduckgo", "bg": None, "plate": "tinted"},
    },
    {
        "id": "perplexity",
        "title": "Perplexity",
        "urlTemplate": "https://www.perplexity.ai/search?q=%s",
        "shortcut": "p",
        "icon": {"type": "iconify", "value": "simple-icons:perplexity", "bg": None, "plate": "tinted"},
    },
    {
        "id": "bilibili",
        "title": "Bilibili",
        "urlTemplate": "https://search.bilibili.com/all?keyword=%s",
        "shortcut": "bili",
        "icon": {"type": "iconify", "value": "simple-icons:bilibili", "bg": None, "plate": "tinted"},
    },
    {
        "id": "baidu",
        "title": "百度",
        "urlTemplate": "https://www.baidu.com/s?wd=%s",
        "shortcut": "bd",
        "icon": {"type": "iconify", "value": "simple-icons:baidu", "bg": None, "plate": "tinted"},
    },
]


class BootlyError(Exception):
    """Structured CLI error mapped to deterministic exit codes."""

    def __init__(
        self,
        message: str,
        code: str = "RUNTIME_ERROR",
        exit_code: int = EXIT_RUNTIME,
        details: Optional[List[Any]] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.exit_code = exit_code
        self.details = details or []


# ---------------------------------------------------------------------------
# Utility Helpers
# ---------------------------------------------------------------------------


def utc_now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_bool_str(val: str) -> bool:
    low = val.strip().lower()
    if low in ("true", "1", "yes", "on", "y"):
        return True
    if low in ("false", "0", "no", "off", "n"):
        return False
    raise BootlyError(
        f"Invalid boolean value '{val}'. Expected true/false.",
        code="USAGE_ERROR",
        exit_code=EXIT_USAGE,
    )


def slugify(text: str, fallback: str = "item") -> str:
    cleaned = text.strip().lower()
    cleaned = re.sub(r"[^a-z0-9]+", "-", cleaned)
    cleaned = re.sub(r"-{2,}", "-", cleaned).strip("-_")
    if not cleaned:
        cleaned = fallback
    if not re.match(r"^[a-z0-9]", cleaned):
        cleaned = f"{fallback}-{cleaned}"
    return cleaned[:64].rstrip("-_") or fallback


def unique_slug(base: str, existing: set) -> str:
    candidate = slugify(base)
    if candidate not in existing and candidate != "all":
        return candidate
    idx = 2
    while True:
        suffix = f"-{idx}"
        trimmed = candidate[: 64 - len(suffix)].rstrip("-_")
        attempt = f"{trimmed}{suffix}"
        if attempt not in existing and attempt != "all":
            return attempt
        idx += 1


def is_safe_http_url(url: str) -> bool:
    if not isinstance(url, str) or not url or any(ch.isspace() for ch in url):
        return False
    parsed = urllib.parse.urlparse(url)
    return parsed.scheme in ("http", "https") and bool(parsed.netloc)


def is_safe_upload_path(path_str: str) -> bool:
    if not isinstance(path_str, str) or not path_str.startswith("/uploads/"):
        return False
    if "\\" in path_str or "//" in path_str or ".." in path_str:
        return False
    rel = path_str[len("/uploads/") :]
    if not rel or rel.startswith("/"):
        return False
    parts = rel.split("/")
    return all(part not in ("", ".", "..") for part in parts)


def normalize_upload_path(path_str: str) -> str:
    norm = re.sub(r"/+", "/", path_str.replace("\\", "/"))
    if not norm.startswith("/"):
        norm = "/" + norm
    return norm


def is_valid_iso8601(ts: str) -> bool:
    if not isinstance(ts, str) or not ts:
        return False
    try:
        candidate = ts[:-1] + "+00:00" if ts.endswith("Z") else ts
        datetime.datetime.fromisoformat(candidate)
        return True
    except ValueError:
        return False


def resolve_paths(
    data_arg: Optional[str] = None,
    uploads_arg: Optional[str] = None,
) -> Tuple[pathlib.Path, pathlib.Path]:
    """Resolve canonical data file path and uploads directory."""
    raw_data = data_arg or os.environ.get("BOOTLY_DATA") or os.environ.get("BOOTLY_DATA_DIR")
    data_path: Optional[pathlib.Path] = None

    if raw_data:
        p = pathlib.Path(raw_data).expanduser().resolve()
        if p.suffix.lower() == ".json":
            data_path = p
        elif (p / "data" / "bootly.json").exists():
            data_path = p / "data" / "bootly.json"
        else:
            data_path = p / "bootly.json"
    else:
        cwd = pathlib.Path.cwd().resolve()
        for parent in [cwd] + list(cwd.parents):
            candidate = parent / "data" / "bootly.json"
            if candidate.exists():
                data_path = candidate
                break
            if (parent / ".git").exists():
                data_path = candidate
                break

        if data_path is None:
            script_root = pathlib.Path(__file__).resolve().parent.parent
            script_repo = script_root / "data" / "bootly.json"
            if script_repo.exists() or (script_root / "package.json").exists():
                data_path = script_repo

        if data_path is None:
            script_shared = pathlib.Path(__file__).resolve().parent.parent / "shared" / "data" / "bootly.json"
            if script_shared.exists() or script_shared.parent.exists():
                data_path = script_shared

        if data_path is None:
            for prod_candidate in (
                pathlib.Path("/var/www/bootly/shared/data/bootly.json"),
                pathlib.Path("/srv/bootly/shared/data/bootly.json"),
            ):
                if prod_candidate.exists() or prod_candidate.parent.exists():
                    data_path = prod_candidate
                    break

        if data_path is None:
            data_path = cwd / "data" / "bootly.json"

    raw_uploads = uploads_arg or os.environ.get("BOOTLY_UPLOADS")
    if raw_uploads:
        uploads_dir = pathlib.Path(raw_uploads).expanduser().resolve()
    else:
        if data_path.parent.name == "data":
            uploads_dir = data_path.parent.parent / "uploads"
        else:
            uploads_dir = data_path.parent / "uploads"

    return data_path, uploads_dir


def find_repo_root(start: Optional[pathlib.Path] = None) -> pathlib.Path:
    base = (start or pathlib.Path.cwd()).resolve()
    for parent in [base] + list(base.parents):
        if (parent / ".git").exists() or (parent / "package.json").exists():
            return parent
    return pathlib.Path(__file__).resolve().parent.parent


def load_env_file(path: pathlib.Path) -> Dict[str, str]:
    env: Dict[str, str] = {}
    if not path.is_file():
        return env
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip()
        if len(v) >= 2 and ((v[0] == '"' and v[-1] == '"') or (v[0] == "'" and v[-1] == "'")):
            v = v[1:-1]
        env[k] = v
    return env


# ---------------------------------------------------------------------------
# Portable Advisory Locking, Atomic Writes & Rolling Backups
# ---------------------------------------------------------------------------


@contextlib.contextmanager
def file_lock(lock_path: pathlib.Path, timeout: float = 5.0) -> Iterator[None]:
    """Portable advisory lock using fcntl (POSIX) or msvcrt (Windows)."""
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(str(lock_path), os.O_CREAT | os.O_RDWR, 0o644)
    locked = False
    deadline = time.monotonic() + timeout
    try:
        while True:
            try:
                if os.name == "nt":
                    import msvcrt

                    os.lseek(fd, 0, os.SEEK_SET)
                    msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
                else:
                    import fcntl

                    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                locked = True
                break
            except (OSError, BlockingIOError):
                if time.monotonic() >= deadline:
                    raise BootlyError(
                        f"Timed out acquiring lock on {lock_path}",
                        code="LOCK_TIMEOUT",
                        exit_code=EXIT_RUNTIME,
                    )
                time.sleep(0.05)
        yield
    finally:
        if locked:
            try:
                if os.name == "nt":
                    import msvcrt

                    os.lseek(fd, 0, os.SEEK_SET)
                    msvcrt.locking(fd, msvcrt.LK_UNLCK, 1)
                else:
                    import fcntl

                    fcntl.flock(fd, fcntl.LOCK_UN)
            except OSError:
                pass
        os.close(fd)


def create_backup(data_path: pathlib.Path, label: Optional[str] = None) -> Optional[pathlib.Path]:
    if not data_path.is_file():
        return None
    backups_dir = data_path.parent / "backups"
    backups_dir.mkdir(parents=True, exist_ok=True)
    now = datetime.datetime.now(datetime.timezone.utc)
    stamp = now.strftime("%Y%m%d-%H%M%S") + f"-{now.microsecond // 1000:03d}"
    suffix = f"-{slugify(label)[:24]}" if label else ""
    dest = backups_dir / f"bootly-{stamp}{suffix}.json"
    # Ensure uniqueness if multiple backups happen within the same millisecond
    counter = 1
    while dest.exists():
        dest = backups_dir / f"bootly-{stamp}{suffix}-{counter}.json"
        counter += 1
    shutil.copy2(str(data_path), str(dest))
    if os.name != "nt":
        try:
            os.chmod(str(dest), 0o644)
        except OSError:
            pass
    prune_backups(backups_dir)
    return dest


def prune_backups(backups_dir: pathlib.Path, keep: int = MAX_BACKUPS) -> List[str]:
    if not backups_dir.is_dir():
        return []
    files = sorted(
        [p for p in backups_dir.iterdir() if p.is_file() and p.suffix == ".json"],
        key=lambda p: (p.stat().st_mtime, p.name),
        reverse=True,
    )
    removed: List[str] = []
    for old in files[keep:]:
        try:
            old.unlink()
            removed.append(old.name)
        except OSError:
            pass
    return removed


def atomic_write_text(dest: pathlib.Path, content: str) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".bootly-tmp-", suffix=dest.suffix or ".tmp", dir=str(dest.parent))
    tmp_path = pathlib.Path(tmp_name)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(content)
            fh.flush()
            os.fsync(fh.fileno())
        if os.name != "nt":
            os.chmod(str(tmp_path), 0o644)
        os.replace(str(tmp_path), str(dest))
    except Exception:
        try:
            if tmp_path.exists():
                tmp_path.unlink()
        except OSError:
            pass
        raise


def atomic_write_json(data_path: pathlib.Path, doc: Dict[str, Any]) -> None:
    payload = json.dumps(doc, indent=2, ensure_ascii=False) + "\n"
    atomic_write_text(data_path, payload)


def load_document(data_path: pathlib.Path) -> Dict[str, Any]:
    if not data_path.is_file():
        raise BootlyError(
            f"Data file not found: {data_path}",
            code="NOT_FOUND",
            exit_code=EXIT_NOT_FOUND,
        )
    try:
        raw = data_path.read_text(encoding="utf-8")
        doc = json.loads(raw)
    except (OSError, json.JSONDecodeError) as exc:
        raise BootlyError(
            f"Failed to parse data file {data_path}: {exc}",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    if not isinstance(doc, dict):
        raise BootlyError(
            "Root JSON value must be an object.",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    return doc


# ---------------------------------------------------------------------------
# Lumen Matrix 01 SVG Spec & Strict Validator (Zero External Dependencies)
# ---------------------------------------------------------------------------


def _split_xml_tag(tag: str) -> Tuple[str, str]:
    if tag.startswith("{"):
        end = tag.find("}")
        if end != -1:
            return tag[1:end], tag[end + 1 :]
    return "", tag


def _parse_hex6_rgb(hex_color: str) -> Tuple[int, int, int]:
    s = hex_color.strip()
    return (int(s[1:3], 16), int(s[3:5], 16), int(s[5:7], 16))


def _check_extreme_luminance_hex(hex_color: str) -> Optional[str]:
    """Return 'near-black' if max(r,g,b) < 30, 'near-white' if min(r,g,b) > 235, else None."""
    r, g, b = _parse_hex6_rgb(hex_color)
    if max(r, g, b) < 30:
        return "near-black"
    if min(r, g, b) > 235:
        return "near-white"
    return None


def _validate_brand_color_arg(brand_color: Optional[str]) -> Optional[str]:
    if brand_color is None:
        return None
    val = brand_color.strip()
    if not HEX6_COLOR_RE.match(val):
        raise BootlyError(
            f"Invalid --brand-color '{brand_color}'. Expected 6-digit hex #RRGGBB.",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    return val.lower()


def extract_primary_brand_color(svg_text: str, fallback: Optional[str] = None) -> Optional[str]:
    """Extract the primary mid-luminance #RRGGBB brand color from an SVG document."""
    try:
        root = ET.fromstring(svg_text)
    except (ET.ParseError, TypeError):
        return fallback

    scores: Dict[str, float] = {}
    first_seen: Dict[str, int] = {}
    chromas: Dict[str, int] = {}
    order = 0

    for elem in root.iter():
        fill_op = 1.0
        raw_fo = elem.attrib.get("fill-opacity")
        if raw_fo is not None:
            try:
                fill_op = float(raw_fo.strip())
            except ValueError:
                fill_op = 1.0
        for attr in ("stroke", "fill"):
            raw = elem.attrib.get(attr)
            if not isinstance(raw, str):
                continue
            val = raw.strip()
            if not HEX6_COLOR_RE.match(val):
                continue
            if _check_extreme_luminance_hex(val) is not None:
                continue
            key = val.lower()
            r, g, b = _parse_hex6_rgb(key)
            chroma = max(r, g, b) - min(r, g, b)
            weight = 1.0 if (attr == "fill" and fill_op < 0.5) else 2.0
            scores[key] = scores.get(key, 0.0) + weight
            if key not in first_seen:
                first_seen[key] = order
                chromas[key] = chroma
                order += 1

    if not scores:
        return fallback

    colorful = [k for k in scores if chromas[k] >= 35]
    candidates = colorful if colorful else list(scores.keys())
    best = max(candidates, key=lambda k: (scores[k], chromas[k], -first_seen[k]))
    return best


def validate_lumen_svg(svg_text: str, strict: bool = False) -> Dict[str, Any]:
    """Validate an SVG document against the Lumen Matrix 01 Brand-Tinted SVG spec (docs/ICON_SYSTEM.md)."""
    errors: List[str] = []
    warnings: List[str] = []

    if not isinstance(svg_text, str):
        return {
            "valid": False,
            "bytes": 0,
            "elementCount": 0,
            "accentCount": 0,
            "brandColors": [],
            "primaryBrandColor": None,
            "kineticHooks": [],
            "errors": ["[SVG_SIZE_EXCEEDED] SVG content must be a UTF-8 string."],
            "warnings": [],
        }

    try:
        raw_bytes = svg_text.encode("utf-8")
    except UnicodeEncodeError as exc:
        return {
            "valid": False,
            "bytes": 0,
            "elementCount": 0,
            "accentCount": 0,
            "brandColors": [],
            "primaryBrandColor": None,
            "kineticHooks": [],
            "errors": [f"[SVG_SIZE_EXCEEDED] Invalid UTF-8 encoding: {exc}"],
            "warnings": [],
        }

    byte_len = len(raw_bytes)
    if byte_len == 0:
        return {
            "valid": False,
            "bytes": 0,
            "elementCount": 0,
            "accentCount": 0,
            "brandColors": [],
            "primaryBrandColor": None,
            "kineticHooks": [],
            "errors": ["[SVG_SIZE_EXCEEDED] SVG content is empty."],
            "warnings": [],
        }
    if byte_len > MAX_SVG_GLYPH_BYTES:
        return {
            "valid": False,
            "bytes": byte_len,
            "elementCount": 0,
            "accentCount": 0,
            "brandColors": [],
            "primaryBrandColor": None,
            "kineticHooks": [],
            "errors": [
                f"[SVG_SIZE_EXCEEDED] SVG size {byte_len} bytes exceeds maximum of {MAX_SVG_GLYPH_BYTES} bytes (8 KB)."
            ],
            "warnings": [],
        }

    if LUMEN_SVG_UNSAFE_XML_RE.search(svg_text) or LUMEN_SVG_UNSAFE_PI_RE.search(svg_text):
        return {
            "valid": False,
            "bytes": byte_len,
            "elementCount": 0,
            "accentCount": 0,
            "brandColors": [],
            "primaryBrandColor": None,
            "kineticHooks": [],
            "errors": [
                "[SVG_UNSAFE_XML] Forbidden XML construct detected (<!DOCTYPE, <!ENTITY, CDATA, or processing instruction)."
            ],
            "warnings": [],
        }

    try:
        root = ET.fromstring(svg_text)
    except ET.ParseError as exc:
        return {
            "valid": False,
            "bytes": byte_len,
            "elementCount": 0,
            "accentCount": 0,
            "brandColors": [],
            "primaryBrandColor": None,
            "kineticHooks": [],
            "errors": [f"[SVG_UNSAFE_XML] Malformed XML: {exc}"],
            "warnings": [],
        }

    root_ns, root_tag = _split_xml_tag(root.tag)
    if root_tag != "svg" or root_ns not in ("", SVG_NS):
        errors.append(
            f"[SVG_INVALID_ROOT] Root element must be <svg> in SVG namespace, got '{root.tag}'."
        )

    raw_vb = root.attrib.get("viewBox")
    norm_vb = " ".join(raw_vb.split()) if isinstance(raw_vb, str) else ""
    if norm_vb != "0 0 24 24":
        errors.append(
            f"[SVG_INVALID_VIEWBOX] Root <svg> must have exact viewBox=\"0 0 24 24\", got {raw_vb!r}."
        )

    element_count = 0
    accent_count = 0
    safe_brand_colors: List[str] = []
    kinetic_hooks: set = set()
    out_of_margin: List[str] = []

    def _walk(elem: ET.Element, is_root: bool) -> None:
        nonlocal element_count, accent_count
        ns, local_tag = _split_xml_tag(elem.tag)
        if not is_root:
            if ns not in ("", SVG_NS) or local_tag not in LUMEN_SVG_ALLOWED_ELEMENTS or local_tag == "svg":
                errors.append(f"[SVG_FORBIDDEN_ELEMENT] Forbidden element '<{local_tag}>'.")
                return

        if local_tag in LUMEN_SVG_GEOMETRIC_ELEMENTS:
            element_count += 1

        allowed_attrs = LUMEN_SVG_ROOT_ATTRS if is_root else LUMEN_SVG_CHILD_ATTRS
        elem_classes: List[str] = []

        for raw_attr, val in elem.attrib.items():
            attr_ns, attr_local = _split_xml_tag(raw_attr)
            compact_val = re.sub(r"\s+", "", val).lower()
            for proto in LUMEN_SVG_FORBIDDEN_PROTOCOLS:
                if proto in compact_val:
                    errors.append(
                        f"[SVG_UNSAFE_VALUE] Forbidden protocol/URI '{proto}' in attribute '{attr_local}' on <{local_tag}>."
                    )
                    break

            if (
                attr_ns
                or attr_local.lower().startswith("on")
                or attr_local in ("style", "href", "src", "id")
                or attr_local not in allowed_attrs
            ):
                attr_display = f"{attr_ns}:{attr_local}" if attr_ns else attr_local
                errors.append(f"[SVG_FORBIDDEN_ATTR] Forbidden attribute '{attr_display}' on <{local_tag}>.")
                continue

            if attr_local in ("fill", "stroke"):
                trimmed = val.strip()
                if trimmed.lower() in ("none", "currentcolor"):
                    pass
                elif HEX6_COLOR_RE.match(trimmed):
                    extreme = _check_extreme_luminance_hex(trimmed)
                    if extreme == "near-black":
                        warnings.append(
                            f"Near-black hardcoded {attr_local}='{trimmed}' on <{local_tag}> (max RGB < 30); use 'currentColor' for dark/light theme parity."
                        )
                    elif extreme == "near-white":
                        warnings.append(
                            f"Near-white hardcoded {attr_local}='{trimmed}' on <{local_tag}> (min RGB > 235); use 'currentColor' for dark/light theme parity."
                        )
                    else:
                        safe_brand_colors.append(trimmed.lower())
                else:
                    errors.append(
                        f"[SVG_HARDCODED_COLOR] Disallowed {attr_local}='{val}' on <{local_tag}>; only 'none', 'currentColor', or 6-digit hex #RRGGBB allowed."
                    )
            elif attr_local in ("fill-opacity", "stroke-opacity", "opacity"):
                try:
                    op_val = float(val.strip())
                    if not math.isfinite(op_val) or op_val < 0.0 or op_val > 1.0:
                        raise ValueError("out of range")
                except ValueError:
                    errors.append(
                        f"[SVG_INVALID_OPACITY] Attribute {attr_local}='{val}' on <{local_tag}> must be a number in [0.0, 1.0]."
                    )
            elif attr_local == "class":
                tokens = val.split()
                elem_classes.extend(tokens)
                for tok in tokens:
                    if tok not in LUMEN_SVG_ALLOWED_CLASSES:
                        errors.append(f"[SVG_INVALID_CLASS] Disallowed class '{tok}' on <{local_tag}>.")
            elif attr_local == "transform":
                if not LUMEN_SVG_TRANSFORM_RE.match(val):
                    errors.append(f"[SVG_INVALID_TRANSFORM] Disallowed transform '{val}' on <{local_tag}>.")

            if local_tag in LUMEN_SVG_GEOMETRIC_ELEMENTS and attr_local in (
                "cx",
                "cy",
                "x",
                "y",
                "x1",
                "y1",
                "x2",
                "y2",
            ):
                try:
                    num = float(val.strip())
                    if not math.isfinite(num) or num < 1.0 or num > 23.0:
                        out_of_margin.append(f"<{local_tag} {attr_local}='{val}'>")
                except ValueError:
                    pass

        if "lm-accent" in elem_classes:
            accent_count += 1
        for tok in elem_classes:
            if tok in LUMEN_SVG_KINETIC_CLASSES:
                kinetic_hooks.add(tok)

        if "lm-k-draw" in elem_classes:
            pl_raw = elem.attrib.get("pathLength")
            valid_pl = False
            if pl_raw is not None:
                try:
                    pl_val = float(pl_raw.strip())
                    valid_pl = math.isfinite(pl_val) and pl_val > 0
                except ValueError:
                    valid_pl = False
            if not valid_pl:
                errors.append(
                    f"[SVG_DRAW_MISSING_PATHLENGTH] Element <{local_tag}> with class 'lm-k-draw' must specify positive numeric pathLength=\"1\"."
                )

        for child in elem:
            _walk(child, is_root=False)

    _walk(root, is_root=True)

    if element_count < 1:
        errors.append("[SVG_EMPTY_GEOMETRY] SVG must contain at least one geometric primitive.")

    # Quality & cohesion advisories (promoted to errors under --strict)
    if accent_count == 0 and not safe_brand_colors:
        warnings.append(
            "Missing brand color or focal accent: use a mid-luminance #RRGGBB brand color or add class='lm-accent' to a focal beacon."
        )
    elif accent_count > 2:
        warnings.append(f"Too many focal accents ({accent_count} > 2): recommend at most 1-2 class='lm-accent' beacons.")
    if not kinetic_hooks:
        warnings.append(
            "Missing kinetic hook: add 1-2 kinetic classes (lm-k-spin, lm-k-pulse, lm-k-nudge, lm-k-float, lm-k-tilt, lm-k-draw)."
        )
    if element_count > 20:
        warnings.append(
            f"High primitive count ({element_count} > 20): simplify to 4-14 primitives for 24px-32px legibility."
        )
    if out_of_margin:
        warnings.append(
            f"Coordinate outside [1, 23] ({', '.join(out_of_margin[:3])}): keep geometry within [2, 22] optical safe area."
        )

    if strict and warnings:
        for w in warnings:
            errors.append(f"[SVG_STRICT_WARNING] {w}")
        warnings = []

    primary_brand = extract_primary_brand_color(svg_text) if safe_brand_colors else None

    return {
        "valid": len(errors) == 0,
        "bytes": byte_len,
        "elementCount": element_count,
        "accentCount": accent_count,
        "brandColors": sorted(set(safe_brand_colors)),
        "primaryBrandColor": primary_brand,
        "kineticHooks": sorted(kinetic_hooks),
        "errors": errors,
        "warnings": warnings,
    }


def build_lumen_icon_spec() -> Dict[str, Any]:
    """Return the machine-readable Lumen Matrix 01 Brand-Tinted SVG specification for AI agents and humans."""
    return {
        "specVersion": "lumen-matrix-01",
        "designSystem": "Lumen Matrix 01 (点阵精密仪 · 品牌精绘矢量体系)",
        "brandIdentity": "Matrix Reticle B (点阵校准标)",
        "storage": {
            "directory": "uploads/glyphs/<site-id>.svg",
            "urlPattern": "^/uploads/glyphs/[a-z0-9][a-z0-9_-]{0,63}\\.svg$",
            "iconSchema": {
                "type": "svg",
                "value": "/uploads/glyphs/<site-id>.svg",
                "bg": None,
                "color": "#93a3ff",
            },
        },
        "canvas": {
            "viewBox": "0 0 24 24",
            "rootAttributesRequired": {"xmlns": SVG_NS, "viewBox": "0 0 24 24", "fill": "none"},
            "omitWidthHeightOnRoot": True,
            "safeArea": [2, 22],
            "strokeWidth": 1.5,
            "detailStrokeWidth": 1.25,
            "strokeLinecap": "round",
            "strokeLinejoin": "round",
            "brandFillOpacityRecommended": [0.18, 0.28],
            "dotRadius": [1.1, 1.4],
            "dotCountRecommended": [1, 4],
            "primitiveCountRecommended": [4, 14],
            "primitiveCountWarningThreshold": 20,
            "maxBytes": MAX_SVG_GLYPH_BYTES,
        },
        "classes": {
            "root": ["lm-glyph"],
            "tone": list(LUMEN_SVG_TONE_CLASSES),
            "kinetic": list(LUMEN_SVG_KINETIC_CLASSES),
            "rules": {
                "lm-accent": "Optional theme-reactive focal beacon (color: var(--accent-primary)); required only when an icon uses purely currentColor without mid-luminance #RRGGBB brand colors.",
                "lm-muted": "Secondary structural geometry (opacity 0.42 idle -> 0.72 hover).",
                "lm-k-spin": "Damped mechanical rotation (0 -> 90deg hover) on balanced/pivoted groups or shapes.",
                "lm-k-pulse": "Single telemetry scale bloom (1 -> 1.38 -> 1.12, 420ms once on hover) on focal dots/LEDs.",
                "lm-k-nudge": "Directional launch impulse (translate 1.25px, -1.25px on hover) on arrows/cursors/chevrons.",
                "lm-k-float": "Micro-levitation (translateY -1.4px on hover) on clouds/cards/celestial objects.",
                "lm-k-tilt": "Tactile instrument tilt (rotate -10deg on hover) on tools/pens/flags/antennas.",
                "lm-k-draw": "Oscilloscope trace sweep on hover; element MUST specify pathLength='1'.",
            },
        },
        "allowlist": {
            "elements": sorted(LUMEN_SVG_ALLOWED_ELEMENTS),
            "geometricPrimitives": sorted(LUMEN_SVG_GEOMETRIC_ELEMENTS),
            "rootAttributes": sorted(LUMEN_SVG_ROOT_ATTRS),
            "childAttributes": sorted(LUMEN_SVG_CHILD_ATTRS),
            "colors": ["none", "currentColor", "^#[0-9a-fA-F]{6}$ (mid-luminance: max(r,g,b)>=30 & min(r,g,b)<=235)"],
            "opacityRange": [0.0, 1.0],
            "classes": sorted(LUMEN_SVG_ALLOWED_CLASSES),
            "transformPattern": LUMEN_SVG_TRANSFORM_RE.pattern,
        },
        "constraints": [
            "Authentic brand silhouette & theme colors: use mid-luminance #RRGGBB hexes vivid on BOTH dark observatory-slate and light braun-ceramic (e.g. #22c55e, #3b82f6, #ef4444, #f97316, #fb7299, #a855f7, #38bdf8, #eab308) with fill-opacity 0.18-0.28 tinted washes + crisp brand strokes.",
            "Dual-theme safety: structural neutrals MUST use 'currentColor'; NEVER hardcode near-black (max RGB < 30, e.g. #000000) or near-white (min RGB > 235, e.g. #ffffff).",
            "Zero box-in-box: icon sits directly on the single-surface tile with no outer square frame box.",
            "Zero <script>, <style>, <foreignObject>, <defs>, <filter>, <image>, <use>, <animate>, <text>, on* handlers, rgb()/hsl(), or external url().",
            "Idle state is 100% calm; apply 1-2 kinetic hooks triggered only on parent .lm-surface hover/focus/active.",
        ],
        "presets": WALLPAPER_PRESETS,
        "examples": LUMEN_SVG_SPEC_EXAMPLES,
        "workflow": [
            "bootly icon spec --json",
            "bootly icon validate <path.svg> --strict --json",
            "bootly site add --group <group> --id <slug> --title '<Title>' --url '<https://...>' --svg-inline '<svg ...>...</svg>' [--brand-color #RRGGBB] --json",
            "bootly icon set <site-id> --svg-file <path.svg> [--brand-color #RRGGBB] --json",
            "bootly icon audit --strict --json",
            "bootly validate --check-files --strict --json",
        ],
    }


def read_svg_input(svg_file: Optional[str], svg_inline: Optional[str]) -> Tuple[str, str]:
    """Read SVG text from --svg-file (or '-' for stdin) or --svg-inline."""
    if svg_file is not None and svg_inline is not None:
        raise BootlyError(
            "Specify only one of --svg-file or --svg-inline.",
            code="USAGE_ERROR",
            exit_code=EXIT_USAGE,
        )
    if svg_inline is not None:
        return (svg_inline, "<inline>")
    if svg_file is not None:
        if svg_file == "-":
            return (sys.stdin.read(), "<stdin>")
        p = pathlib.Path(svg_file).expanduser().resolve()
        if not p.is_file():
            raise BootlyError(
                f"SVG file not found: '{p}'",
                code="NOT_FOUND",
                exit_code=EXIT_NOT_FOUND,
            )
        try:
            raw = p.read_bytes()
        except OSError as exc:
            raise BootlyError(f"Failed to read SVG file '{p}': {exc}", code="RUNTIME_ERROR", exit_code=EXIT_RUNTIME)
        if len(raw) > MAX_SVG_GLYPH_BYTES:
            raise BootlyError(
                f"SVG file '{p}' exceeds maximum size of {MAX_SVG_GLYPH_BYTES} bytes ({len(raw)} bytes).",
                code="SVG_VALIDATION_ERROR",
                exit_code=EXIT_VALIDATION,
                details=[
                    f"[SVG_SIZE_EXCEEDED] SVG size {len(raw)} bytes exceeds maximum of {MAX_SVG_GLYPH_BYTES} bytes (8 KB)."
                ],
            )
        try:
            return (raw.decode("utf-8"), str(p))
        except UnicodeDecodeError as exc:
            raise BootlyError(
                f"SVG file '{p}' is not valid UTF-8: {exc}",
                code="SVG_VALIDATION_ERROR",
                exit_code=EXIT_VALIDATION,
                details=[f"[SVG_SIZE_EXCEEDED] Invalid UTF-8 encoding: {exc}"],
            )
    raise BootlyError("Missing SVG source.", code="USAGE_ERROR", exit_code=EXIT_USAGE)


def prepare_lumen_svg_glyph(
    site_id: str,
    svg_text: str,
    strict: bool = False,
    brand_color: Optional[str] = None,
) -> Tuple[Dict[str, Any], Dict[str, Any], str]:
    """Validate SVG text and prepare canonical icon dict + normalized SVG markup."""
    if not SLUG_RE.match(site_id):
        raise BootlyError(
            f"Invalid site slug ID for SVG glyph: '{site_id}'",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    explicit_color = _validate_brand_color_arg(brand_color)
    res = validate_lumen_svg(svg_text, strict=strict)
    if not res["valid"]:
        raise BootlyError(
            f"Lumen Matrix SVG validation failed ({len(res['errors'])} error(s)).",
            code="SVG_VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
            details=res["errors"],
        )
    normalized = svg_text.strip() + "\n"
    resolved_color = explicit_color or res.get("primaryBrandColor")
    icon_obj: Dict[str, Any] = {
        "type": "svg",
        "value": f"/uploads/glyphs/{site_id}.svg",
        "bg": None,
    }
    if resolved_color is not None:
        icon_obj["color"] = resolved_color
    return (icon_obj, res, normalized)


def write_lumen_svg_glyph(
    site_id: str,
    normalized_svg: str,
    uploads_dir: pathlib.Path,
    dry_run: bool = False,
) -> pathlib.Path:
    dest = uploads_dir / "glyphs" / f"{site_id}.svg"
    if not dry_run:
        atomic_write_text(dest, normalized_svg)
    return dest


# ---------------------------------------------------------------------------
# Canonical Schema & Semantic Validator (Zero External Dependencies)
# ---------------------------------------------------------------------------


def _validate_icon(
    icon: Any,
    path: str,
    errors: List[str],
    warnings: List[str],
    uploads_dir: Optional[pathlib.Path],
    check_files: bool,
    strict: bool,
    referenced_uploads: set,
) -> None:
    if not isinstance(icon, dict):
        errors.append(f"{path}: must be an object")
        return
    allowed_keys = {"type", "value", "bg", "color", "plate"}
    extra = set(icon.keys()) - allowed_keys
    if extra:
        errors.append(f"{path}: unknown keys {sorted(extra)}")
    itype = icon.get("type")
    ival = icon.get("value")
    if itype not in VALID_ICON_TYPES:
        errors.append(f"{path}.type: must be one of {VALID_ICON_TYPES}")
    if not isinstance(ival, str) or not ival.strip():
        errors.append(f"{path}.value: must be a non-empty string")
    elif itype == "svg":
        if not SVG_GLYPH_PATH_RE.match(ival):
            errors.append(
                f"{path}.value: svg icon must match /uploads/glyphs/<slug>.svg, got '{ival}'"
            )
        else:
            rel = ival[len("/uploads/") :]
            referenced_uploads.add(rel)
            if check_files and uploads_dir is not None:
                svg_path = uploads_dir / rel
                if not svg_path.is_file():
                    errors.append(f"{path}.value: missing local svg glyph '{svg_path}'")
                else:
                    try:
                        svg_text = svg_path.read_text(encoding="utf-8")
                    except (OSError, UnicodeDecodeError) as exc:
                        errors.append(f"{path}.value: failed to read svg glyph '{svg_path}': {exc}")
                    else:
                        svg_res = validate_lumen_svg(svg_text, strict=strict)
                        for err in svg_res["errors"]:
                            errors.append(f"{path} ({ival}): {err}")
                        for warn in svg_res["warnings"]:
                            warnings.append(f"{path} ({ival}): {warn}")
    elif itype == "image":
        if ival.startswith("/uploads/"):
            if not is_safe_upload_path(ival):
                errors.append(f"{path}.value: unsafe local upload path '{ival}'")
            else:
                rel = ival[len("/uploads/") :]
                referenced_uploads.add(rel)
                if check_files and uploads_dir is not None:
                    if not (uploads_dir / rel).is_file():
                        errors.append(f"{path}.value: missing local file '{uploads_dir / rel}'")
        elif not is_safe_http_url(ival):
            errors.append(f"{path}.value: image icon must be an http(s) URL or /uploads/... path")
    bg = icon.get("bg")
    if bg is not None:
        if not isinstance(bg, str) or not COLOR_RE.match(bg):
            errors.append(f"{path}.bg: must be null or valid CSS hex/rgb(a) color, got {bg!r}")
    color = icon.get("color")
    if color is not None:
        if not isinstance(color, str) or not HEX6_COLOR_RE.match(color):
            errors.append(f"{path}.color: must be null or 6-digit hex #RRGGBB, got {color!r}")
    plate = icon.get("plate")
    if plate is not None and plate not in VALID_ICON_PLATES:
        errors.append(f"{path}.plate: must be one of {VALID_ICON_PLATES}")


def validate_document(
    doc: Any,
    uploads_dir: Optional[pathlib.Path] = None,
    check_files: bool = False,
    strict: bool = False,
) -> Tuple[List[str], List[str]]:
    """Validate Bootly document against schema and semantic invariants.

    Returns `(errors, warnings)`.
    """
    errors: List[str] = []
    warnings: List[str] = []
    referenced_uploads: set = set()

    if not isinstance(doc, dict):
        return (["root: document must be a JSON object"], [])

    allowed_top = {"$schema", "version", "updatedAt", "meta", "appearance", "search", "dock", "groups", "items"}
    extra_top = set(doc.keys()) - allowed_top
    if extra_top:
        errors.append(f"root: unexpected properties {sorted(extra_top)}")

    for req in ("version", "updatedAt", "meta", "appearance", "search", "dock", "groups", "items"):
        if req not in doc:
            errors.append(f"root: missing required property '{req}'")

    if doc.get("version") != 1 or isinstance(doc.get("version"), bool):
        errors.append("version: must equal integer 1")

    if not is_valid_iso8601(doc.get("updatedAt", "")):
        errors.append("updatedAt: must be a valid ISO-8601 date-time string")

    # meta
    meta = doc.get("meta")
    if not isinstance(meta, dict):
        errors.append("meta: must be an object")
    else:
        extra_meta = set(meta.keys()) - {"title", "brand", "subtitle", "description", "footer", "favicon"}
        if extra_meta:
            errors.append(f"meta: unexpected properties {sorted(extra_meta)}")
        for req_s in ("title", "brand"):
            if not isinstance(meta.get(req_s), str) or not meta.get(req_s, "").strip():
                errors.append(f"meta.{req_s}: must be a non-empty string")
        for opt_s in ("subtitle", "description", "footer"):
            if opt_s in meta and not isinstance(meta[opt_s], str):
                errors.append(f"meta.{opt_s}: must be a string")
        fav = meta.get("favicon")
        if fav is not None:
            if not isinstance(fav, str):
                errors.append("meta.favicon: must be a string or null")
            elif fav.startswith("/uploads/"):
                if not is_safe_upload_path(fav):
                    errors.append(f"meta.favicon: unsafe local upload path '{fav}'")
                else:
                    rel = fav[len("/uploads/") :]
                    referenced_uploads.add(rel)
                    if check_files and uploads_dir is not None and not (uploads_dir / rel).is_file():
                        errors.append(f"meta.favicon: missing local file '{uploads_dir / rel}'")

    # appearance
    app = doc.get("appearance")
    if not isinstance(app, dict):
        errors.append("appearance: must be an object")
    else:
        allowed_app = {
            "defaultViewMode",
            "defaultDensity",
            "themeTone",
            "clock",
            "wallpaper",
            "showDock",
            "showNetworkToggle",
            "openInNewTab",
        }
        extra_app = set(app.keys()) - allowed_app
        if extra_app:
            errors.append(f"appearance: unexpected properties {sorted(extra_app)}")
        if app.get("defaultViewMode") not in VALID_VIEW_MODES:
            errors.append(f"appearance.defaultViewMode: must be one of {VALID_VIEW_MODES}")
        if app.get("defaultDensity") not in VALID_DENSITIES:
            errors.append(f"appearance.defaultDensity: must be one of {VALID_DENSITIES}")
        if app.get("themeTone") not in VALID_THEME_TONES:
            errors.append(f"appearance.themeTone: must be one of {VALID_THEME_TONES}")
        for bf in ("showDock", "showNetworkToggle", "openInNewTab"):
            if not isinstance(app.get(bf), bool):
                errors.append(f"appearance.{bf}: must be a boolean")

        clock = app.get("clock")
        if not isinstance(clock, dict):
            errors.append("appearance.clock: must be an object")
        else:
            extra_c = set(clock.keys()) - {"show", "showSeconds", "format24h"}
            if extra_c:
                errors.append(f"appearance.clock: unexpected properties {sorted(extra_c)}")
            for cf in ("show", "showSeconds", "format24h"):
                if not isinstance(clock.get(cf), bool):
                    errors.append(f"appearance.clock.{cf}: must be a boolean")

        wp = app.get("wallpaper")
        if not isinstance(wp, dict):
            errors.append("appearance.wallpaper: must be an object")
        else:
            extra_wp = set(wp.keys()) - {"type", "value", "blur", "scrim"}
            if extra_wp:
                errors.append(f"appearance.wallpaper: unexpected properties {sorted(extra_wp)}")
            wtype = wp.get("type")
            wval = wp.get("value")
            if wtype not in VALID_WALLPAPER_TYPES:
                errors.append(f"appearance.wallpaper.type: must be one of {VALID_WALLPAPER_TYPES}")
            if not isinstance(wval, str) or not wval.strip():
                errors.append("appearance.wallpaper.value: must be a non-empty string")
            elif wtype == "preset":
                canonical_preset, was_legacy = resolve_wallpaper_preset(wval)
                if canonical_preset is None:
                    errors.append(
                        f"appearance.wallpaper.value: unknown preset '{wval}', expected one of {VALID_WALLPAPER_PRESET_IDS}"
                    )
                elif was_legacy:
                    warnings.append(
                        f"appearance.wallpaper.value: legacy preset '{wval}' is deprecated; migrate to '{canonical_preset}'"
                    )
            elif wtype == "url" and not is_safe_http_url(wval):
                errors.append(f"appearance.wallpaper.value: invalid http(s) URL '{wval}'")
            elif wtype == "upload":
                if not is_safe_upload_path(wval):
                    errors.append(f"appearance.wallpaper.value: unsafe upload path '{wval}'")
                else:
                    rel = wval[len("/uploads/") :]
                    referenced_uploads.add(rel)
                    if check_files and uploads_dir is not None and not (uploads_dir / rel).is_file():
                        errors.append(f"appearance.wallpaper.value: missing local file '{uploads_dir / rel}'")

            blur = wp.get("blur")
            if isinstance(blur, bool) or not isinstance(blur, (int, float)) or not (0 <= blur <= 40):
                errors.append("appearance.wallpaper.blur: must be a number in [0, 40]")
            scrim = wp.get("scrim")
            if isinstance(scrim, bool) or not isinstance(scrim, (int, float)) or not (0 <= scrim <= 0.85):
                errors.append("appearance.wallpaper.scrim: must be a number in [0, 0.85]")

    # search
    search = doc.get("search")
    if not isinstance(search, dict):
        errors.append("search: must be an object")
    else:
        extra_s = set(search.keys()) - {"show", "defaultEngineId", "openInNewTab", "engines"}
        if extra_s:
            errors.append(f"search: unexpected properties {sorted(extra_s)}")
        for bf in ("show", "openInNewTab"):
            if not isinstance(search.get(bf), bool):
                errors.append(f"search.{bf}: must be a boolean")
        engines = search.get("engines")
        engine_ids: set = set()
        if not isinstance(engines, list) or len(engines) == 0:
            errors.append("search.engines: must be a non-empty array")
        else:
            for idx, eng in enumerate(engines):
                epath = f"search.engines[{idx}]"
                if not isinstance(eng, dict):
                    errors.append(f"{epath}: must be an object")
                    continue
                extra_e = set(eng.keys()) - {"id", "title", "urlTemplate", "shortcut", "icon"}
                if extra_e:
                    errors.append(f"{epath}: unexpected properties {sorted(extra_e)}")
                eid = eng.get("id")
                if not isinstance(eid, str) or not SLUG_RE.match(eid):
                    errors.append(f"{epath}.id: invalid slug '{eid}'")
                elif eid in engine_ids:
                    errors.append(f"{epath}.id: duplicate search engine id '{eid}'")
                else:
                    engine_ids.add(eid)
                if not isinstance(eng.get("title"), str) or not eng["title"].strip():
                    errors.append(f"{epath}.title: must be a non-empty string")
                tpl = eng.get("urlTemplate")
                if not isinstance(tpl, str) or not is_safe_http_url(tpl.replace("%s", "test")) or "%s" not in tpl:
                    errors.append(f"{epath}.urlTemplate: must be a valid http(s) URL containing '%s'")
                if "shortcut" in eng and not isinstance(eng["shortcut"], str):
                    errors.append(f"{epath}.shortcut: must be a string")
                if "icon" in eng and eng["icon"] is not None:
                    _validate_icon(
                        eng["icon"],
                        f"{epath}.icon",
                        errors,
                        warnings,
                        uploads_dir,
                        check_files,
                        strict,
                        referenced_uploads,
                    )
        def_id = search.get("defaultEngineId")
        if not isinstance(def_id, str) or def_id not in engine_ids:
            errors.append(f"search.defaultEngineId: '{def_id}' does not match any search engine id")

    # groups
    groups = doc.get("groups")
    group_ids: set = set()
    if not isinstance(groups, list):
        errors.append("groups: must be an array")
    else:
        for idx, grp in enumerate(groups):
            gpath = f"groups[{idx}]"
            if not isinstance(grp, dict):
                errors.append(f"{gpath}: must be an object")
                continue
            extra_g = set(grp.keys()) - {"id", "title", "icon", "description", "order"}
            if extra_g:
                errors.append(f"{gpath}: unexpected properties {sorted(extra_g)}")
            gid = grp.get("id")
            if not isinstance(gid, str) or not SLUG_RE.match(gid):
                errors.append(f"{gpath}.id: invalid slug '{gid}'")
            elif gid == "all":
                errors.append(f"{gpath}.id: reserved group id 'all' is forbidden")
            elif gid in group_ids:
                errors.append(f"{gpath}.id: duplicate group id '{gid}'")
            else:
                group_ids.add(gid)
            if not isinstance(grp.get("title"), str) or not grp["title"].strip():
                errors.append(f"{gpath}.title: must be a non-empty string")
            if not isinstance(grp.get("icon"), str) or not grp["icon"].strip():
                errors.append(f"{gpath}.icon: must be a non-empty string")
            if "description" in grp and not isinstance(grp["description"], str):
                errors.append(f"{gpath}.description: must be a string")
            order = grp.get("order")
            if isinstance(order, bool) or not isinstance(order, int) or order < 0:
                errors.append(f"{gpath}.order: must be an integer >= 0")

    # items
    items = doc.get("items")
    item_ids: set = set()
    seen_urls: Dict[str, str] = {}
    if not isinstance(items, list):
        errors.append("items: must be an array")
    else:
        for idx, item in enumerate(items):
            ipath = f"items[{idx}]"
            if not isinstance(item, dict):
                errors.append(f"{ipath}: must be an object")
                continue
            allowed_item = {
                "id",
                "groupId",
                "title",
                "url",
                "lanUrl",
                "lanOnly",
                "description",
                "icon",
                "openInNewTab",
                "tags",
                "order",
            }
            extra_i = set(item.keys()) - allowed_item
            if extra_i:
                errors.append(f"{ipath}: unexpected properties {sorted(extra_i)}")
            iid = item.get("id")
            if not isinstance(iid, str) or not SLUG_RE.match(iid):
                errors.append(f"{ipath}.id: invalid slug '{iid}'")
            elif iid in item_ids:
                errors.append(f"{ipath}.id: duplicate item id '{iid}'")
            else:
                item_ids.add(iid)
            gid = item.get("groupId")
            if not isinstance(gid, str) or gid not in group_ids:
                errors.append(f"{ipath}.groupId: unknown groupId '{gid}'")
            if not isinstance(item.get("title"), str) or not item["title"].strip():
                errors.append(f"{ipath}.title: must be a non-empty string")
            url = item.get("url")
            if not is_safe_http_url(url):
                errors.append(f"{ipath}.url: invalid or unsafe URL '{url}'")
            elif strict:
                norm_u = url.rstrip("/")
                if norm_u in seen_urls:
                    warnings.append(f"duplicate URL '{url}' on items '{seen_urls[norm_u]}' and '{iid}'")
                else:
                    seen_urls[norm_u] = str(iid)
            lan_url = item.get("lanUrl")
            if lan_url is not None and not is_safe_http_url(lan_url):
                errors.append(f"{ipath}.lanUrl: must be null or valid http(s) URL, got '{lan_url}'")
            if "lanOnly" in item and not isinstance(item["lanOnly"], bool):
                errors.append(f"{ipath}.lanOnly: must be a boolean")
            if not isinstance(item.get("description"), str):
                errors.append(f"{ipath}.description: must be a string")
            _validate_icon(
                item.get("icon"),
                f"{ipath}.icon",
                errors,
                warnings,
                uploads_dir,
                check_files,
                strict,
                referenced_uploads,
            )
            if not isinstance(item.get("openInNewTab"), bool):
                errors.append(f"{ipath}.openInNewTab: must be a boolean")
            tags = item.get("tags")
            if not isinstance(tags, list) or len(tags) > 10:
                errors.append(f"{ipath}.tags: must be an array of at most 10 strings")
            else:
                seen_t: set = set()
                for t in tags:
                    if not isinstance(t, str) or not t.strip():
                        errors.append(f"{ipath}.tags: tags must be non-empty strings")
                    elif t in seen_t:
                        errors.append(f"{ipath}.tags: duplicate tag '{t}'")
                    seen_t.add(t)
            order = item.get("order")
            if isinstance(order, bool) or not isinstance(order, int) or order < 0:
                errors.append(f"{ipath}.order: must be an integer >= 0")

    # dock
    dock = doc.get("dock")
    if not isinstance(dock, list):
        errors.append("dock: must be an array")
    else:
        if len(dock) > 12:
            errors.append("dock: cannot exceed 12 pinned items")
        seen_dock: set = set()
        for idx, did in enumerate(dock):
            if not isinstance(did, str) or did not in item_ids:
                errors.append(f"dock[{idx}]: unknown site id '{did}'")
            elif did in seen_dock:
                errors.append(f"dock[{idx}]: duplicate site id '{did}'")
            else:
                seen_dock.add(did)

    if strict and check_files and uploads_dir is not None and uploads_dir.is_dir():
        disk_files = {
            p.relative_to(uploads_dir).as_posix()
            for p in uploads_dir.rglob("*")
            if p.is_file()
        }
        orphans = sorted(disk_files - referenced_uploads)
        if orphans:
            warnings.append(f"unreferenced files in uploads/: {len(orphans)} ({', '.join(orphans[:5])})")

    return (errors, warnings)


# ---------------------------------------------------------------------------
# SSRF-Guarded Favicon Discovery & Downloader
# ---------------------------------------------------------------------------


def _check_ip_public(ip_str: str) -> None:
    ip = ipaddress.ip_address(ip_str)
    if (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
        or not ip.is_global
    ):
        raise BootlyError(
            f"Blocked non-public IP address '{ip_str}' (SSRF protection). Pass --allow-private to override.",
            code="SSRF_BLOCKED",
            exit_code=EXIT_VALIDATION,
        )


def assert_ssrf_safe(url: str, allow_private: bool = False) -> None:
    if not is_safe_http_url(url):
        raise BootlyError(
            f"Unsafe URL scheme or malformed URL: '{url}'. Only http:// and https:// are permitted.",
            code="SSRF_BLOCKED",
            exit_code=EXIT_VALIDATION,
        )
    if allow_private:
        return
    parsed = urllib.parse.urlparse(url)
    host = parsed.hostname
    if not host:
        raise BootlyError(f"URL missing host: '{url}'", code="SSRF_BLOCKED", exit_code=EXIT_VALIDATION)
    low_host = host.lower().rstrip(".")
    if low_host in ("localhost", "localhost.localdomain") or low_host.endswith(".localhost") or low_host.endswith(".local"):
        raise BootlyError(
            f"Blocked local hostname '{host}' (SSRF protection). Pass --allow-private to override.",
            code="SSRF_BLOCKED",
            exit_code=EXIT_VALIDATION,
        )
    # Direct IP literal check first
    try:
        _check_ip_public(host)
        return
    except ValueError:
        pass
    # DNS resolution check
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise BootlyError(
            f"Failed to resolve host '{host}': {exc}",
            code="NETWORK_ERROR",
            exit_code=EXIT_RUNTIME,
        )
    if not infos:
        raise BootlyError(f"Host '{host}' resolved to no addresses", code="NETWORK_ERROR", exit_code=EXIT_RUNTIME)
    for info in infos:
        sockaddr = info[4]
        _check_ip_public(sockaddr[0])


class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    def __init__(self, allow_private: bool = False) -> None:
        super().__init__()
        self.allow_private = allow_private

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[override]
        assert_ssrf_safe(newurl, allow_private=self.allow_private)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _download_bytes_safe(
    url: str,
    allow_private: bool = False,
    max_bytes: int = MAX_ICON_BYTES,
    timeout: int = HTTP_TIMEOUT_SECONDS,
) -> Tuple[bytes, str, str]:
    """Download URL safely with SSRF guard and strict size cap.

    Returns `(body, content_type, final_url)`.
    """
    assert_ssrf_safe(url, allow_private=allow_private)
    opener = urllib.request.build_opener(_SafeRedirectHandler(allow_private=allow_private))
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    try:
        with opener.open(req, timeout=timeout) as resp:
            final_url = resp.geturl()
            assert_ssrf_safe(final_url, allow_private=allow_private)
            content_type = (resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            content_len = resp.headers.get("Content-Length")
            if content_len and content_len.isdigit() and int(content_len) > max_bytes:
                raise BootlyError(
                    f"Remote asset exceeds maximum size of {max_bytes} bytes ({content_len} bytes).",
                    code="ASSET_TOO_LARGE",
                    exit_code=EXIT_VALIDATION,
                )
            chunks: List[bytes] = []
            total = 0
            while True:
                chunk = resp.read(65536)
                if not chunk:
                    break
                total += len(chunk)
                if total > max_bytes:
                    raise BootlyError(
                        f"Remote asset exceeded maximum size of {max_bytes} bytes while downloading.",
                        code="ASSET_TOO_LARGE",
                        exit_code=EXIT_VALIDATION,
                    )
                chunks.append(chunk)
            return (b"".join(chunks), content_type, final_url)
    except BootlyError:
        raise
    except (urllib.error.URLError, OSError, TimeoutError) as exc:
        raise BootlyError(
            f"HTTP request failed for '{url}': {exc}",
            code="NETWORK_ERROR",
            exit_code=EXIT_RUNTIME,
        )


def _detect_image_extension(data: bytes, content_type: str, url: str) -> Optional[str]:
    ct_map = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/jpg": "jpg",
        "image/gif": "gif",
        "image/webp": "webp",
        "image/svg+xml": "svg",
        "image/x-icon": "ico",
        "image/vnd.microsoft.icon": "ico",
        "image/avif": "avif",
    }
    if content_type in ct_map:
        return ct_map[content_type]
    # Inspect magic bytes
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if data.startswith(b"RIFF") and len(data) >= 12 and data[8:12] == b"WEBP":
        return "webp"
    if data.startswith(b"\x00\x00\x01\x00") or data.startswith(b"\x00\x00\x02\x00"):
        return "ico"
    head_text = data[:512].lstrip()
    if head_text.startswith(b"<svg") or (head_text.startswith(b"<?xml") and b"<svg" in data[:2048]):
        return "svg"
    if content_type.startswith("image/"):
        path_ext = pathlib.Path(urllib.parse.urlparse(url).path).suffix.lstrip(".").lower()
        if path_ext in ("png", "jpg", "jpeg", "gif", "webp", "svg", "ico", "avif"):
            return "jpg" if path_ext == "jpeg" else path_ext
    return None


class _FaviconLinkParser(html.parser.HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.candidates: List[Tuple[int, str]] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        if tag.lower() != "link":
            return
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        rel = attr_map.get("rel", "").lower()
        href = attr_map.get("href", "").strip()
        if not href or "icon" not in rel:
            return
        tokens = set(rel.split())
        if "apple-touch-icon" in tokens or "apple-touch-icon-precomposed" in tokens:
            priority = 10
        elif "svg" in attr_map.get("type", "").lower() or href.lower().endswith(".svg"):
            priority = 20
        elif "icon" in tokens and "mask-icon" not in tokens:
            priority = 30
        else:
            priority = 40
        self.candidates.append((priority, href))


def fetch_icon_to_uploads(
    target_url: str,
    uploads_dir: pathlib.Path,
    allow_private: bool = False,
    dry_run: bool = False,
) -> Dict[str, Any]:
    """Discover and download favicon or direct image into `<uploads>/icons/<sha16>.<ext>`."""
    body, content_type, final_url = _download_bytes_safe(target_url, allow_private=allow_private)
    ext = _detect_image_extension(body, content_type, final_url)
    chosen_url = final_url

    if ext is None:
        # Treat as HTML page and discover favicon candidates
        candidates: List[str] = []
        if "html" in content_type or b"<html" in body[:2048].lower() or b"<link" in body[:8192].lower():
            parser = _FaviconLinkParser()
            try:
                parser.feed(body.decode("utf-8", errors="ignore"))
            except Exception:
                pass
            for _, href in sorted(parser.candidates, key=lambda x: x[0]):
                candidates.append(urllib.parse.urljoin(final_url, href))
        parsed = urllib.parse.urlparse(final_url)
        root_favicon = f"{parsed.scheme}://{parsed.netloc}/favicon.ico"
        if root_favicon not in candidates:
            candidates.append(root_favicon)

        fetched = None
        last_err: Optional[str] = None
        for cand in candidates:
            try:
                c_body, c_ct, c_final = _download_bytes_safe(cand, allow_private=allow_private)
                c_ext = _detect_image_extension(c_body, c_ct, c_final)
                if c_ext:
                    fetched = (c_body, c_ct, c_final, c_ext)
                    break
                last_err = f"Candidate '{cand}' returned non-image content-type '{c_ct}'"
            except BootlyError as exc:
                last_err = exc.message
        if fetched is None:
            raise BootlyError(
                f"Could not find a valid image icon from '{target_url}'" + (f" ({last_err})" if last_err else ""),
                code="ICON_FETCH_FAILED",
                exit_code=EXIT_RUNTIME,
            )
        body, content_type, chosen_url, ext = fetched

    digest = hashlib.sha256(body).hexdigest()[:16]
    rel_path = f"icons/{digest}.{ext}"
    dest = uploads_dir / rel_path
    if not dry_run:
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(body)
        if os.name != "nt":
            try:
                os.chmod(str(dest), 0o644)
            except OSError:
                pass
    return {
        "sourceUrl": chosen_url,
        "uploadPath": f"/uploads/{rel_path}",
        "diskPath": str(dest),
        "bytes": len(body),
        "ext": ext,
        "contentType": content_type,
    }


# ---------------------------------------------------------------------------
# Entity Resolution & Order Normalization Helpers
# ---------------------------------------------------------------------------


def find_group(doc: Dict[str, Any], key: str) -> Dict[str, Any]:
    for g in doc["groups"]:
        if g["id"] == key:
            return g
    by_title = [g for g in doc["groups"] if g["title"] == key]
    if len(by_title) == 1:
        return by_title[0]
    if len(by_title) > 1:
        raise BootlyError(
            f"Ambiguous group title '{key}'; specify group ID instead.",
            code="CONFLICT",
            exit_code=EXIT_CONFLICT,
        )
    raise BootlyError(f"Group not found: '{key}'", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)


def find_site(doc: Dict[str, Any], key: str) -> Dict[str, Any]:
    for item in doc["items"]:
        if item["id"] == key:
            return item
    by_title = [item for item in doc["items"] if item["title"] == key]
    if len(by_title) == 1:
        return by_title[0]
    if len(by_title) > 1:
        ids = [i["id"] for i in by_title]
        raise BootlyError(
            f"Ambiguous site title '{key}' matches IDs {ids}; specify exact site ID.",
            code="CONFLICT",
            exit_code=EXIT_CONFLICT,
        )
    raise BootlyError(f"Site not found: '{key}'", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)


def normalize_group_orders(doc: Dict[str, Any]) -> None:
    doc["groups"].sort(key=lambda g: (g.get("order", 0), g["id"]))
    for idx, grp in enumerate(doc["groups"]):
        grp["order"] = idx


def normalize_item_orders(doc: Dict[str, Any], group_id: Optional[str] = None) -> None:
    target_groups = [group_id] if group_id else [g["id"] for g in doc["groups"]]
    for gid in target_groups:
        group_items = [i for i in doc["items"] if i["groupId"] == gid]
        group_items.sort(key=lambda i: (i.get("order", 0), i["id"]))
        for idx, item in enumerate(group_items):
            item["order"] = idx
    group_rank = {g["id"]: g["order"] for g in doc["groups"]}
    doc["items"].sort(key=lambda i: (group_rank.get(i["groupId"], 9999), i["order"], i["id"]))


def _validate_local_image_upload(
    src_file: pathlib.Path,
    max_bytes: int,
    kind: str = "image",
) -> Tuple[bytes, str]:
    """Validate local image upload extension allowlist and byte size cap before reading."""
    if not src_file.is_file():
        raise BootlyError(
            f"Local {kind} file not found: '{src_file}'",
            code="NOT_FOUND",
            exit_code=EXIT_NOT_FOUND,
        )
    ext = src_file.suffix.lstrip(".").lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise BootlyError(
            f"Unsupported {kind} extension '.{ext or '(none)'}'. Allowed: {', '.join(ALLOWED_IMAGE_EXTS)}.",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    size = src_file.stat().st_size
    if size > max_bytes:
        raise BootlyError(
            f"Local {kind} file exceeds maximum size of {max_bytes} bytes ({size} bytes).",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    raw = src_file.read_bytes()
    if len(raw) > max_bytes:
        raise BootlyError(
            f"Local {kind} file exceeds maximum size of {max_bytes} bytes.",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    norm_ext = "jpg" if ext == "jpeg" else ext
    return raw, norm_ext


def parse_icon_spec(
    icon_type: Optional[str],
    icon_val: Optional[str],
    icon_bg: Optional[str],
    icon_plate: Optional[str],
    uploads_dir: pathlib.Path,
    title: str,
    dry_run: bool = False,
) -> Dict[str, Any]:
    """Parse flexible icon arguments (including shorthand `iconify:...`, `text:...`, local file)."""
    itype = icon_type
    ival = icon_val

    def _stage_local_icon(path_str: str) -> str:
        src_file = pathlib.Path(path_str).expanduser().resolve()
        raw, ext = _validate_local_image_upload(src_file, max_bytes=MAX_ICON_BYTES, kind="icon")
        digest = hashlib.sha256(raw).hexdigest()[:16]
        rel = f"icons/{digest}.{ext}"
        dest = uploads_dir / rel
        if not dry_run:
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(str(src_file), str(dest))
            if os.name != "nt":
                try:
                    os.chmod(str(dest), 0o644)
                except OSError:
                    pass
        return f"/uploads/{rel}"

    if ival is not None and itype is None:
        if ival.startswith("iconify:"):
            itype = "iconify"
            ival = ival[len("iconify:") :]
        elif ival.startswith("text:"):
            itype = "text"
            ival = ival[len("text:") :]
        elif ival.startswith("/uploads/") or is_safe_http_url(ival):
            itype = "image"
        elif pathlib.Path(ival).expanduser().is_file():
            itype = "image"
            ival = _stage_local_icon(ival)
        elif ":" in ival and not ival.startswith(("http:", "https:")):
            itype = "iconify"
        else:
            itype = "text"
    elif ival is not None and itype == "image":
        if not ival.startswith("/uploads/") and not is_safe_http_url(ival) and pathlib.Path(ival).expanduser().is_file():
            ival = _stage_local_icon(ival)

    if itype is None or ival is None:
        itype = "text"
        ival = (title.strip()[:2] or "S").upper()

    default_plate = "pearl" if itype == "image" else "tinted"
    return {
        "type": itype,
        "value": ival,
        "bg": icon_bg if icon_bg else None,
        "plate": icon_plate or default_plate,
    }


def save_mutated_document(
    data_path: pathlib.Path,
    uploads_dir: pathlib.Path,
    doc: Dict[str, Any],
    dry_run: bool = False,
    no_backup: bool = False,
    check_files: bool = False,
) -> Optional[str]:
    """Validate, optionally back up, and atomically persist a mutated document."""
    doc["updatedAt"] = utc_now_iso()
    errors, _ = validate_document(doc, uploads_dir=uploads_dir, check_files=check_files)
    if errors:
        raise BootlyError(
            f"Validation failed ({len(errors)} error(s)); no changes written.",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
            details=errors,
        )
    if dry_run:
        return None
    backup_path = None if no_backup else create_backup(data_path)
    atomic_write_json(data_path, doc)
    return str(backup_path) if backup_path else None


# ---------------------------------------------------------------------------
# Sun-Panel Migration Engine
# ---------------------------------------------------------------------------


def _load_sunpanel_source(source_path: pathlib.Path) -> Dict[str, Any]:
    if not source_path.is_file():
        raise BootlyError(
            f"Sun-Panel source not found: {source_path}",
            code="NOT_FOUND",
            exit_code=EXIT_NOT_FOUND,
        )
    if source_path.suffix.lower() == ".json":
        try:
            return json.loads(source_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise BootlyError(
                f"Failed to parse Sun-Panel JSON '{source_path}': {exc}",
                code="VALIDATION_ERROR",
                exit_code=EXIT_VALIDATION,
            )

    # Otherwise attempt SQLite database read
    try:
        con = sqlite3.connect(str(source_path))
        con.row_factory = sqlite3.Row
    except sqlite3.Error as exc:
        raise BootlyError(
            f"Failed to open Sun-Panel SQLite database '{source_path}': {exc}",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    try:
        groups = [dict(r) for r in con.execute("SELECT id, icon, title, description, sort, deleted_at FROM item_icon_group")]
        items = []
        for r in con.execute(
            "SELECT id, icon_json, title, url, lan_url, description, open_method, sort, item_icon_group_id, deleted_at FROM item_icon"
        ):
            row = dict(r)
            try:
                row["icon_parsed"] = json.loads(row["icon_json"]) if row.get("icon_json") else {}
            except json.JSONDecodeError:
                row["icon_parsed"] = {}
            items.append(row)
        user_config = []
        for r in con.execute("SELECT user_id, panel_json, search_engine_json FROM user_config"):
            row = dict(r)
            for jf in ("panel_json", "search_engine_json"):
                if isinstance(row.get(jf), str) and row[jf]:
                    try:
                        row[jf] = json.loads(row[jf])
                    except json.JSONDecodeError:
                        pass
            user_config.append(row)
        module_config = []
        for r in con.execute("SELECT id, name, value_json FROM module_config"):
            row = dict(r)
            if isinstance(row.get("value_json"), str) and row["value_json"]:
                try:
                    row["value_json"] = json.loads(row["value_json"])
                except json.JSONDecodeError:
                    pass
            module_config.append(row)
        return {
            "groups": groups,
            "items": items,
            "user_config": user_config,
            "module_config": module_config,
        }
    except sqlite3.Error as exc:
        raise BootlyError(
            f"SQLite query failed on '{source_path}': {exc}",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
        )
    finally:
        con.close()


def _generate_host_aware_slug(title: str, url: str, is_duplicate_title: bool, used_ids: set) -> str:
    parsed = urllib.parse.urlparse(url)
    host = (parsed.hostname or "").lower()
    host_no_www = host[4:] if host.startswith("www.") else host
    host_parts = [p for p in host_no_www.split(".") if p]
    path_parts = [p for p in parsed.path.split("/") if p]

    # Prefer clean ASCII title slug when unique & ASCII-rich
    ascii_title = re.sub(r"[^a-zA-Z0-9]+", "-", title.strip().lower()).strip("-")

    if is_duplicate_title:
        # Disambiguate cleanly using host (e.g., uptime-tsio-top vs uptime-kuma-github)
        if host_no_www.endswith(".tsio.top") and host_parts:
            base = f"{host_parts[0]}-tsio-top"
        elif host_no_www == "github.com" and len(path_parts) >= 2:
            base = f"{path_parts[1]}-github"
        elif host_no_www:
            base = host_no_www.replace(".", "-")
        else:
            base = ascii_title or "site"
    else:
        if host_no_www == "tsio.top":
            base = "tsio-home"
        elif host_no_www.endswith(".tsio.top") and host_parts:
            base = f"{host_parts[0]}-tsio"
        elif ascii_title and len(ascii_title) >= 2:
            base = ascii_title
        elif host_no_www == "github.com" and len(path_parts) >= 2:
            base = f"{path_parts[0]}-{path_parts[1]}"
        elif host_parts:
            # Drop common generic TLD if >=2 parts
            stem = host_parts[:-1] if len(host_parts) >= 2 and host_parts[-1] in ("com", "org", "net", "cn", "io", "dev", "app", "top", "cc", "me", "co", "ai", "xyz") else host_parts
            base = "-".join(stem) if stem else host_no_www
        else:
            base = "site"

    slug = unique_slug(base, used_ids)
    used_ids.add(slug)
    return slug


def migrate_sunpanel(
    source_path: pathlib.Path,
    uploads_src: pathlib.Path,
    data_path: pathlib.Path,
    uploads_dst: pathlib.Path,
    keep_empty_groups: bool = False,
    decode_data_uris: bool = True,
    dock_top: int = 7,
    dry_run: bool = False,
    no_backup: bool = False,
) -> Dict[str, Any]:
    raw = _load_sunpanel_source(source_path)
    raw_groups = [g for g in raw.get("groups", []) if not g.get("deleted_at")]
    raw_items = [i for i in raw.get("items", []) if not i.get("deleted_at")]

    items_by_legacy_gid: Dict[int, List[Dict[str, Any]]] = {}
    for item in raw_items:
        gid = item.get("item_icon_group_id")
        items_by_legacy_gid.setdefault(gid, []).append(item)

    raw_groups.sort(key=lambda g: (g.get("sort", 0), g.get("id", 0)))

    groups: List[Dict[str, Any]] = []
    legacy_to_new_gid: Dict[int, str] = {}
    dropped_groups: List[str] = []
    used_group_ids: set = set()

    for g in raw_groups:
        legacy_id = g["id"]
        title = (g.get("title") or "").strip()
        group_items = items_by_legacy_gid.get(legacy_id, [])
        if not group_items and not keep_empty_groups:
            dropped_groups.append(title or f"group-{legacy_id}")
            continue
        if title in SUNPANEL_GROUP_MAP:
            mapped_id, mapped_icon = SUNPANEL_GROUP_MAP[title]
            gid = unique_slug(mapped_id, used_group_ids)
            icon_name = mapped_icon
        else:
            gid = unique_slug(f"group-{legacy_id}", used_group_ids)
            icon_name = "folder"
        used_group_ids.add(gid)
        legacy_to_new_gid[legacy_id] = gid
        groups.append(
            {
                "id": gid,
                "title": title,
                "icon": icon_name,
                "description": (g.get("description") or "").strip(),
                "order": len(groups),
            }
        )

    # Detect duplicate titles across active items for host-aware slugging
    title_counts: Dict[str, int] = {}
    for item in raw_items:
        t = (item.get("title") or "").strip()
        title_counts[t] = title_counts.get(t, 0) + 1

    used_item_ids: set = set()
    items: List[Dict[str, Any]] = []
    files_to_copy: Dict[str, pathlib.Path] = {}
    decoded_files: Dict[str, bytes] = {}
    stats = {
        "localImages": 0,
        "remoteImages": 0,
        "decodedDataUris": 0,
        "iconifyIcons": 0,
        "textIcons": 0,
        "fixedDoubleSlashes": 0,
        "normalizedLegacyBg": 0,
        "lanEnabled": 0,
        "lanOnly": 0,
    }

    for g in groups:
        # Find legacy id
        legacy_id = next(k for k, v in legacy_to_new_gid.items() if v == g["id"])
        g_items = sorted(items_by_legacy_gid.get(legacy_id, []), key=lambda x: (x.get("sort", 0), x.get("id", 0)))
        for order_idx, item in enumerate(g_items):
            title = (item.get("title") or "").strip()
            url = (item.get("url") or "").strip()
            lan_raw = (item.get("lan_url") or "").strip()
            lan_url: Optional[str] = lan_raw if lan_raw else None
            lan_only = bool(lan_url and lan_url.rstrip("/") == url.rstrip("/"))
            if lan_url:
                stats["lanEnabled"] += 1
            if lan_only:
                stats["lanOnly"] += 1

            desc = (item.get("description") or "").strip()
            open_new_tab = item.get("open_method", 2) != 1

            ip = item.get("icon_parsed")
            if not isinstance(ip, dict):
                try:
                    ip = json.loads(item.get("icon_json") or "{}")
                except json.JSONDecodeError:
                    ip = {}

            item_type = ip.get("itemType")
            raw_bg = (ip.get("backgroundColor") or "").strip()
            if raw_bg.lower() == "#2a2a2a6b" or raw_bg == "":
                if raw_bg.lower() == "#2a2a2a6b":
                    stats["normalizedLegacyBg"] += 1
                norm_bg: Optional[str] = None
            elif COLOR_RE.match(raw_bg):
                norm_bg = raw_bg
            else:
                norm_bg = None

            if item_type == 1:
                text_val = (ip.get("text") or "").strip() or (title[:2] or "S")
                icon_obj = {"type": "text", "value": text_val, "bg": norm_bg, "plate": "tinted"}
                stats["textIcons"] += 1
            elif item_type == 3:
                iconify_val = (ip.get("text") or "").strip()
                icon_obj = {"type": "iconify", "value": iconify_val, "bg": norm_bg, "plate": "tinted"}
                stats["iconifyIcons"] += 1
            else:
                src = (ip.get("src") or "").strip()
                if src.startswith("data:image/") and decode_data_uris:
                    m = DATA_URI_RE.match(src)
                    if not m:
                        raise BootlyError(
                            f"Invalid data URI icon on item '{title}' (id={item.get('id')})",
                            code="VALIDATION_ERROR",
                            exit_code=EXIT_VALIDATION,
                        )
                    subtype = m.group("subtype").lower()
                    ext_map = {"png": "png", "jpeg": "jpg", "jpg": "jpg", "svg+xml": "svg", "webp": "webp", "x-icon": "ico", "gif": "gif"}
                    ext = ext_map.get(subtype, "png")
                    blob = base64.b64decode(m.group("data"))
                    digest = hashlib.sha256(blob).hexdigest()[:16]
                    rel = f"icons/{digest}.{ext}"
                    decoded_files[rel] = blob
                    icon_obj = {"type": "image", "value": f"/uploads/{rel}", "bg": norm_bg, "plate": "pearl"}
                    stats["decodedDataUris"] += 1
                elif src.startswith("/uploads/") or src.startswith("uploads/"):
                    if "//" in src:
                        stats["fixedDoubleSlashes"] += 1
                    norm_src = normalize_upload_path(src)
                    rel = norm_src[len("/uploads/") :]
                    src_disk = uploads_src / rel
                    if not src_disk.is_file():
                        raise BootlyError(
                            f"Referenced upload file missing in --uploads-src: {src_disk}",
                            code="NOT_FOUND",
                            exit_code=EXIT_NOT_FOUND,
                        )
                    files_to_copy[rel] = src_disk
                    icon_obj = {"type": "image", "value": norm_src, "bg": norm_bg, "plate": "pearl"}
                    stats["localImages"] += 1
                elif is_safe_http_url(src):
                    icon_obj = {"type": "image", "value": src, "bg": norm_bg, "plate": "pearl"}
                    stats["remoteImages"] += 1
                else:
                    icon_obj = {"type": "text", "value": (title[:2] or "S"), "bg": norm_bg, "plate": "tinted"}
                    stats["textIcons"] += 1

            slug = _generate_host_aware_slug(
                title=title,
                url=url,
                is_duplicate_title=title_counts.get(title, 0) > 1,
                used_ids=used_item_ids,
            )

            entry: Dict[str, Any] = {
                "id": slug,
                "groupId": g["id"],
                "title": title,
                "url": url,
                "lanUrl": lan_url,
                "lanOnly": lan_only,
                "description": desc,
                "icon": icon_obj,
                "openInNewTab": open_new_tab,
                "tags": [],
                "order": order_idx,
            }
            items.append(entry)

    # Seed dock from quick-links core *.tsio.top services (excluding LAN-only)
    quick_items = [i for i in items if i["groupId"] == "quick-links" and not i["lanOnly"]]
    tsio_quick = [i for i in quick_items if (urllib.parse.urlparse(i["url"]).hostname or "").endswith("tsio.top")]
    dock_pool = tsio_quick if tsio_quick else quick_items
    dock_ids = [i["id"] for i in dock_pool[: max(0, min(dock_top, 12))]]

    # Pick favicon from tsio-home if migrated
    favicon_path: Optional[str] = None
    for i in items:
        if i["id"] == "tsio-home" and i["icon"]["type"] == "image" and i["icon"]["value"].startswith("/uploads/"):
            favicon_path = i["icon"]["value"]
            break

    # Extract clock / search preferences from user_config & module_config if present
    clock_show_seconds = True
    show_network_toggle = True
    search_new_window = True
    user_cfgs = raw.get("user_config") or []
    if user_cfgs and isinstance(user_cfgs[0], dict):
        panel_json = user_cfgs[0].get("panel_json")
        if isinstance(panel_json, dict):
            if isinstance(panel_json.get("clockShowSecond"), bool):
                clock_show_seconds = panel_json["clockShowSecond"]
            if isinstance(panel_json.get("netModeChangeButtonShow"), bool):
                show_network_toggle = panel_json["netModeChangeButtonShow"]
    for mc in raw.get("module_config") or []:
        if isinstance(mc, dict) and mc.get("name") == "module-deskModuleSearchBox":
            vj = mc.get("value_json")
            if isinstance(vj, dict) and isinstance(vj.get("newWindowOpen"), bool):
                search_new_window = vj["newWindowOpen"]

    doc: Dict[str, Any] = {
        "$schema": "./bootly.schema.json",
        "version": 1,
        "updatedAt": utc_now_iso(),
        "meta": {
            "title": "光溯星河 · Bootly",
            "brand": "光溯星河 · Bootly",
            "subtitle": "个人空间导航站",
            "description": "光溯星河个人空间导航站",
            "footer": "© 2024–2026 光溯星河 · Bootly",
            "favicon": favicon_path,
        },
        "appearance": {
            "defaultViewMode": "grid",
            "defaultDensity": "comfortable",
            "themeTone": "auto",
            "clock": {
                "show": True,
                "showSeconds": clock_show_seconds,
                "format24h": True,
            },
            "wallpaper": {
                "type": "preset",
                "value": "observatory-slate",
                "blur": 0,
                "scrim": 0,
            },
            "showDock": True,
            "showNetworkToggle": show_network_toggle,
            "openInNewTab": True,
        },
        "search": {
            "show": True,
            "defaultEngineId": "bing",
            "openInNewTab": search_new_window,
            "engines": copy.deepcopy(DEFAULT_SEARCH_ENGINES),
        },
        "dock": dock_ids,
        "groups": groups,
        "items": items,
    }

    # Copy active upload files and write decoded data URIs first (unless dry-run)
    copied_count = 0
    if not dry_run:
        uploads_dst.mkdir(parents=True, exist_ok=True)
        for rel, src_disk in sorted(files_to_copy.items()):
            dest = uploads_dst / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            if src_disk.resolve() != dest.resolve():
                shutil.copy2(str(src_disk), str(dest))
                if os.name != "nt":
                    try:
                        os.chmod(str(dest), 0o644)
                    except OSError:
                        pass
            copied_count += 1
        for rel, blob in sorted(decoded_files.items()):
            dest = uploads_dst / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(blob)
            if os.name != "nt":
                try:
                    os.chmod(str(dest), 0o644)
                except OSError:
                    pass
            copied_count += 1

    # Validate before writing bootly.json
    errors, warnings = validate_document(doc, uploads_dir=uploads_dst, check_files=not dry_run)
    if errors:
        raise BootlyError(
            f"Migration produced invalid document ({len(errors)} error(s)).",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
            details=errors,
        )

    backup_path = None
    if not dry_run:
        with file_lock(data_path.parent / ".bootly.lock"):
            if not no_backup:
                bp = create_backup(data_path, label="pre-migrate")
                backup_path = str(bp) if bp else None
            atomic_write_json(data_path, doc)

    return {
        "dataPath": str(data_path),
        "uploadsDir": str(uploads_dst),
        "groups": len(groups),
        "droppedGroups": dropped_groups,
        "items": len(items),
        "dock": dock_ids,
        "copiedUploadFiles": len(files_to_copy) + len(decoded_files) if dry_run else copied_count,
        "uniqueLocalUploads": len(files_to_copy),
        "decodedDataUris": len(decoded_files),
        "breakdown": stats,
        "backup": backup_path,
        "warnings": warnings,
        "dryRun": dry_run,
    }


# ---------------------------------------------------------------------------
# SSH / SCP Sync Helpers
# ---------------------------------------------------------------------------


def _resolve_sync_config(args: argparse.Namespace) -> Dict[str, Any]:
    repo_root = find_repo_root()
    env_file = load_env_file(repo_root / ".env.deploy.local")

    def get_val(flag_val: Optional[str], env_key: str, default: str) -> str:
        if flag_val:
            return flag_val
        if os.environ.get(env_key):
            return os.environ[env_key]
        if env_file.get(env_key):
            return env_file[env_key]
        return default

    host = get_val(getattr(args, "host", None), "DEPLOY_SSH_HOST", "")
    port = get_val(getattr(args, "port", None), "DEPLOY_SSH_PORT", "22")
    user = get_val(getattr(args, "user", None), "DEPLOY_SSH_USER", "")
    deploy_dir = get_val(
        None,
        "DEPLOY_DIR",
        "",
    ).rstrip("/")
    remote_shared = get_val(
        getattr(args, "remote_dir", None),
        "BOOTLY_REMOTE_SHARED",
        f"{deploy_dir}/shared" if deploy_dir else "",
    ).rstrip("/")
    if not host or not user or not remote_shared:
        raise BootlyError(
            "Missing sync configuration. Set DEPLOY_SSH_HOST, DEPLOY_SSH_USER, and DEPLOY_DIR in .env.deploy.local (or pass --host, --user, --remote-dir).",
            EXIT_USAGE,
        )
    identity = getattr(args, "identity", None) or os.environ.get("DEPLOY_SSH_KEY") or env_file.get("DEPLOY_SSH_KEY")
    return {
        "host": host,
        "port": str(port),
        "user": user,
        "remoteShared": remote_shared,
        "identity": identity,
        "target": f"{user}@{host}",
    }


def _run_subprocess(cmd: List[str]) -> subprocess.CompletedProcess:
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
    except OSError as exc:
        raise BootlyError(
            f"Failed to execute '{cmd[0]}': {exc}",
            code="RUNTIME_ERROR",
            exit_code=EXIT_RUNTIME,
        )
    if proc.returncode != 0:
        raise BootlyError(
            f"Command failed ({proc.returncode}): {' '.join(cmd)}\n{proc.stderr.strip() or proc.stdout.strip()}",
            code="SYNC_ERROR",
            exit_code=EXIT_RUNTIME,
        )
    return proc


def _ssh_base(cfg: Dict[str, Any]) -> List[str]:
    cmd = ["ssh", "-p", cfg["port"], "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=accept-new"]
    if cfg.get("identity"):
        cmd.extend(["-i", cfg["identity"]])
    cmd.append(cfg["target"])
    return cmd


def _scp_base(cfg: Dict[str, Any]) -> List[str]:
    cmd = ["scp", "-P", cfg["port"], "-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=accept-new"]
    if cfg.get("identity"):
        cmd.extend(["-i", cfg["identity"]])
    return cmd


def _create_uploads_tarball(uploads_dir: pathlib.Path, dest_tar: pathlib.Path) -> int:
    """Pack uploads_dir into a portable POSIX-path gzip tarball; returns file count."""
    count = 0
    with tarfile.open(str(dest_tar), "w:gz") as tf:
        if uploads_dir.is_dir():
            for p in sorted(uploads_dir.rglob("*")):
                if p.is_file():
                    arcname = p.relative_to(uploads_dir).as_posix()
                    tf.add(str(p), arcname=arcname, recursive=False)
                    count += 1
    return count


def _safe_extract_uploads_tarball(tar_path: pathlib.Path, uploads_dir: pathlib.Path) -> int:
    """Validate every member against traversal/symlink attacks before extracting into uploads_dir."""
    uploads_root = uploads_dir.resolve()
    uploads_root.mkdir(parents=True, exist_ok=True)
    extracted = 0
    with tarfile.open(str(tar_path), "r:*") as tf:
        members = tf.getmembers()
        validated: List[Tuple[tarfile.TarInfo, pathlib.Path]] = []
        for member in members:
            raw_name = member.name
            if raw_name in (".", "./"):
                continue
            if "\\" in raw_name or raw_name.startswith("/"):
                raise BootlyError(
                    f"Unsafe archive member path '{raw_name}' rejected.",
                    code="VALIDATION_ERROR",
                    exit_code=EXIT_VALIDATION,
                )
            norm_rel = pathlib.PurePosixPath(raw_name)
            if norm_rel.is_absolute() or ".." in norm_rel.parts:
                raise BootlyError(
                    f"Path traversal in archive member '{raw_name}' rejected.",
                    code="VALIDATION_ERROR",
                    exit_code=EXIT_VALIDATION,
                )
            if not (member.isfile() or member.isdir()):
                raise BootlyError(
                    f"Unsupported archive member type for '{raw_name}' (symlinks/devices blocked).",
                    code="VALIDATION_ERROR",
                    exit_code=EXIT_VALIDATION,
                )
            dest = (uploads_root / pathlib.Path(*norm_rel.parts)).resolve()
            try:
                dest.relative_to(uploads_root)
            except ValueError:
                raise BootlyError(
                    f"Archive member escapes uploads root: '{raw_name}'.",
                    code="VALIDATION_ERROR",
                    exit_code=EXIT_VALIDATION,
                )
            validated.append((member, dest))

        for member, dest in validated:
            if member.isdir():
                dest.mkdir(parents=True, exist_ok=True)
            else:
                dest.parent.mkdir(parents=True, exist_ok=True)
                src_fh = tf.extractfile(member)
                if src_fh is None:
                    continue
                with src_fh, open(str(dest), "wb") as out_fh:
                    shutil.copyfileobj(src_fh, out_fh)
                if os.name != "nt":
                    try:
                        os.chmod(str(dest), 0o644)
                    except OSError:
                        pass
                extracted += 1
    return extracted


def _run_subprocess_bytes(cmd: List[str]) -> bytes:
    try:
        proc = subprocess.run(cmd, capture_output=True, check=False)
    except OSError as exc:
        raise BootlyError(
            f"Failed to execute '{cmd[0]}': {exc}",
            code="RUNTIME_ERROR",
            exit_code=EXIT_RUNTIME,
        )
    if proc.returncode != 0:
        err_msg = (proc.stderr or proc.stdout).decode("utf-8", errors="replace").strip()
        raise BootlyError(
            f"Command failed ({proc.returncode}): {' '.join(cmd)}\n{err_msg}",
            code="SYNC_ERROR",
            exit_code=EXIT_RUNTIME,
        )
    return proc.stdout


def cmd_sync_pull(
    args: argparse.Namespace,
    data_path: pathlib.Path,
    uploads_dir: pathlib.Path,
    dry_run: bool,
    no_backup: bool,
) -> Dict[str, Any]:
    cfg = _resolve_sync_config(args)
    remote_data = f"{cfg['remoteShared']}/data/bootly.json"
    remote_uploads = f"{cfg['remoteShared']}/uploads"

    if dry_run:
        return {
            "action": "pull",
            "remote": f"{cfg['target']}:{cfg['remoteShared']}",
            "localData": str(data_path),
            "localUploads": str(uploads_dir),
            "skipUploads": bool(args.skip_uploads),
            "transport": "ssh+tarfile",
            "dryRun": True,
        }

    extracted_uploads = 0
    with tempfile.TemporaryDirectory(prefix="bootly-pull-") as tmpdir:
        tmp_json = pathlib.Path(tmpdir) / "bootly.json"
        _run_subprocess(_scp_base(cfg) + [f"{cfg['target']}:{remote_data}", str(tmp_json)])
        pulled_doc = load_document(tmp_json)
        errors, warnings = validate_document(pulled_doc, uploads_dir=uploads_dir, check_files=False)
        if errors:
            raise BootlyError(
                f"Remote bootly.json failed validation ({len(errors)} error(s)); local file untouched.",
                code="VALIDATION_ERROR",
                exit_code=EXIT_VALIDATION,
                details=errors,
            )

        if not args.skip_uploads:
            tmp_tar = pathlib.Path(tmpdir) / "uploads.tar.gz"
            tar_cmd = (
                f"set -e; "
                f"SUDO=''; if [ ! -r {shlex.quote(remote_uploads)} ] && [ \"$(id -u)\" -ne 0 ] && command -v sudo >/dev/null 2>&1; then SUDO='sudo'; fi; "
                f"if [ -d {shlex.quote(remote_uploads)} ]; then "
                f"$SUDO tar -czf - -C {shlex.quote(remote_uploads)} .; "
                f"fi"
            )
            tar_bytes = _run_subprocess_bytes(_ssh_base(cfg) + [tar_cmd])
            if tar_bytes:
                tmp_tar.write_bytes(tar_bytes)
                extracted_uploads = _safe_extract_uploads_tarball(tmp_tar, uploads_dir)

        with file_lock(data_path.parent / ".bootly.lock"):
            backup = None if no_backup else create_backup(data_path, label="pre-pull")
            atomic_write_json(data_path, pulled_doc)

    return {
        "action": "pull",
        "remote": f"{cfg['target']}:{cfg['remoteShared']}",
        "localData": str(data_path),
        "localUploads": str(uploads_dir),
        "groups": len(pulled_doc["groups"]),
        "items": len(pulled_doc["items"]),
        "extractedUploads": extracted_uploads,
        "backup": str(backup) if backup else None,
        "warnings": warnings,
    }


def cmd_sync_push(
    args: argparse.Namespace,
    data_path: pathlib.Path,
    uploads_dir: pathlib.Path,
    dry_run: bool,
) -> Dict[str, Any]:
    cfg = _resolve_sync_config(args)
    doc = load_document(data_path)
    errors, warnings = validate_document(doc, uploads_dir=uploads_dir, check_files=True)
    if errors:
        raise BootlyError(
            f"Local validation failed ({len(errors)} error(s)); aborting push.",
            code="VALIDATION_ERROR",
            exit_code=EXIT_VALIDATION,
            details=errors,
        )

    remote_shared = cfg["remoteShared"]
    remote_data_dir = f"{remote_shared}/data"
    remote_backups_dir = f"{remote_data_dir}/backups"
    remote_uploads_dir = f"{remote_shared}/uploads"
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d-%H%M%S")
    remote_tmp_json = f"/tmp/bootly-push-{stamp}.json"
    remote_tmp_tar = f"/tmp/bootly-push-{stamp}-uploads.tar.gz"

    if dry_run:
        return {
            "action": "push",
            "remote": f"{cfg['target']}:{remote_shared}",
            "localData": str(data_path),
            "localUploads": str(uploads_dir),
            "groups": len(doc["groups"]),
            "items": len(doc["items"]),
            "skipUploads": bool(args.skip_uploads),
            "transport": "tarfile+scp+ssh-sudo",
            "staging": {"json": remote_tmp_json, "uploadsTar": None if args.skip_uploads else remote_tmp_tar},
            "dryRun": True,
            "warnings": warnings,
        }

    uploaded_files = 0
    with tempfile.TemporaryDirectory(prefix="bootly-push-") as tmpdir:
        has_uploads_tar = False
        if not args.skip_uploads and uploads_dir.is_dir():
            local_tar = pathlib.Path(tmpdir) / "uploads.tar.gz"
            uploaded_files = _create_uploads_tarball(uploads_dir, local_tar)
            if uploaded_files > 0:
                _run_subprocess(_scp_base(cfg) + [str(local_tar), f"{cfg['target']}:{remote_tmp_tar}"])
                has_uploads_tar = True

        _run_subprocess(_scp_base(cfg) + [str(data_path), f"{cfg['target']}:{remote_tmp_json}"])

    # Remote atomic install script with $SUDO auto-detection, backup pruning (30), and /tmp cleanup
    q_shared = shlex.quote(remote_shared)
    q_data_dir = shlex.quote(remote_data_dir)
    q_backups = shlex.quote(remote_backups_dir)
    q_uploads = shlex.quote(remote_uploads_dir)
    q_data_file = shlex.quote(f"{remote_data_dir}/bootly.json")
    q_backup_file = shlex.quote(f"{remote_backups_dir}/bootly-{stamp}.json")
    q_staged_next = shlex.quote(f"{remote_data_dir}/.bootly-next-{stamp}.json")
    q_tmp_json = shlex.quote(remote_tmp_json)
    q_tmp_tar = shlex.quote(remote_tmp_tar)

    extract_step = (
        f"$SUDO tar -xzf {q_tmp_tar} -C {q_uploads}; "
        if has_uploads_tar
        else ""
    )
    remote_script = (
        f"set -e; "
        f"cleanup() {{ rm -f {q_tmp_json} {q_tmp_tar}; }}; "
        f"trap cleanup EXIT; "
        f"SUDO=''; "
        f"if [ \"$(id -u)\" -ne 0 ] && command -v sudo >/dev/null 2>&1; then "
        f"  if [ ! -d {q_shared} ] || [ ! -w {q_shared} ] || ( [ -d {q_data_dir} ] && [ ! -w {q_data_dir} ] ); then SUDO='sudo'; fi; "
        f"fi; "
        f"$SUDO mkdir -p {q_backups} {q_uploads}; "
        f"{extract_step}"
        f"if [ -f {q_data_file} ]; then "
        f"  $SUDO cp -a {q_data_file} {q_backup_file}; "
        f"  OLD_BACKUPS=$(ls -1t {q_backups}/bootly-*.json 2>/dev/null | tail -n +{MAX_BACKUPS + 1} || true); "
        f"  if [ -n \"$OLD_BACKUPS\" ]; then echo \"$OLD_BACKUPS\" | xargs -r $SUDO rm -f; fi; "
        f"fi; "
        f"$SUDO cp {q_tmp_json} {q_staged_next}; "
        f"$SUDO chmod 0644 {q_staged_next}; "
        f"$SUDO mv -f {q_staged_next} {q_data_file}; "
        f"$SUDO chmod -R a+rX {q_uploads}"
    )
    _run_subprocess(_ssh_base(cfg) + [remote_script])

    return {
        "action": "push",
        "remote": f"{cfg['target']}:{remote_shared}",
        "localData": str(data_path),
        "groups": len(doc["groups"]),
        "items": len(doc["items"]),
        "uploadedFiles": uploaded_files,
        "skipUploads": bool(args.skip_uploads),
        "warnings": warnings,
    }


# ---------------------------------------------------------------------------
# Command Handlers
# ---------------------------------------------------------------------------


def compute_stats(doc: Dict[str, Any], data_path: pathlib.Path, uploads_dir: pathlib.Path) -> Dict[str, Any]:
    icon_counts = {"svg": 0, "imageLocal": 0, "imageRemote": 0, "iconify": 0, "text": 0}
    lan_enabled = 0
    lan_only = 0
    for item in doc.get("items", []):
        if item.get("lanUrl"):
            lan_enabled += 1
        if item.get("lanOnly"):
            lan_only += 1
        ic = item.get("icon") or {}
        t = ic.get("type")
        v = ic.get("value", "")
        if t == "svg":
            icon_counts["svg"] += 1
        elif t == "image":
            if v.startswith("/uploads/"):
                icon_counts["imageLocal"] += 1
            else:
                icon_counts["imageRemote"] += 1
        elif t == "iconify":
            icon_counts["iconify"] += 1
        elif t == "text":
            icon_counts["text"] += 1

    upload_file_count = 0
    if uploads_dir.is_dir():
        upload_file_count = sum(1 for p in uploads_dir.rglob("*") if p.is_file())

    backups_dir = data_path.parent / "backups"
    backup_count = (
        sum(1 for p in backups_dir.iterdir() if p.is_file() and p.suffix == ".json")
        if backups_dir.is_dir()
        else 0
    )

    errors, warnings = validate_document(doc, uploads_dir=uploads_dir, check_files=True)
    per_group = []
    for g in sorted(doc.get("groups", []), key=lambda x: x.get("order", 0)):
        cnt = sum(1 for i in doc.get("items", []) if i.get("groupId") == g["id"])
        per_group.append({"id": g["id"], "title": g["title"], "order": g["order"], "items": cnt})

    return {
        "version": doc.get("version"),
        "updatedAt": doc.get("updatedAt"),
        "dataPath": str(data_path),
        "uploadsDir": str(uploads_dir),
        "valid": len(errors) == 0,
        "validationErrors": errors,
        "warnings": warnings,
        "counts": {
            "groups": len(doc.get("groups", [])),
            "items": len(doc.get("items", [])),
            "dock": len(doc.get("dock", [])),
            "searchEngines": len(doc.get("search", {}).get("engines", [])),
            "lanEnabled": lan_enabled,
            "lanOnly": lan_only,
            "uploadFiles": upload_file_count,
            "backups": backup_count,
        },
        "icons": icon_counts,
        "wallpaper": doc.get("appearance", {}).get("wallpaper"),
        "defaultSearchEngine": doc.get("search", {}).get("defaultEngineId"),
        "groups": per_group,
    }


def format_human(command: str, data: Any) -> str:
    if command in ("status", "stats"):
        c = data["counts"]
        lines = [
            f"Bootly Status ({'VALID' if data['valid'] else 'INVALID'})",
            f"  Data:    {data['dataPath']}",
            f"  Uploads: {data['uploadsDir']} ({c['uploadFiles']} files)",
            f"  Updated: {data['updatedAt']}",
            f"  Counts:  {c['groups']} groups, {c['items']} sites, {c['dock']} dock, {c['searchEngines']} search engines",
            f"  LAN:     {c['lanEnabled']} LAN-enabled ({c['lanOnly']} LAN-only)",
            f"  Icons:   {data['icons']['svg']} svg, {data['icons']['imageLocal']} local, {data['icons']['imageRemote']} remote, {data['icons']['iconify']} iconify, {data['icons']['text']} text",
            f"  Backups: {c['backups']}",
        ]
        if data["validationErrors"]:
            lines.append("  Errors:")
            for err in data["validationErrors"]:
                lines.append(f"    - {err}")
        return "\n".join(lines)

    if command == "validate":
        lines = [f"Validation passed: {data['dataPath']} ({data['groups']} groups, {data['items']} sites)"]
        for w in data.get("warnings", []):
            lines.append(f"  Warning: {w}")
        return "\n".join(lines)

    if command in ("site.list", "site.search"):
        items = data["items"]
        if not items:
            return "No matching sites."
        lines = [f"Sites ({len(items)}):"]
        for it in items:
            lan = " [LAN-ONLY]" if it.get("lanOnly") else (" [LAN]" if it.get("lanUrl") else "")
            lines.append(f"  {it['id']:<26} [{it['groupId']}] {it['title']} -> {it['url']}{lan}")
        return "\n".join(lines)

    if command == "group.list":
        lines = [f"Groups ({len(data['groups'])}):"]
        for g in data["groups"]:
            lines.append(f"  {g['order']:>2}. {g['id']:<18} {g['title']} ({g['itemCount']} sites, icon={g['icon']})")
        return "\n".join(lines)

    if command == "dock.list":
        items = data["dock"]
        if not items:
            return "Dock is empty."
        lines = [f"Pinned Dock ({len(items)}):"]
        for idx, it in enumerate(items):
            lines.append(f"  {idx}. {it['id']:<20} {it['title']} -> {it['url']}")
        return "\n".join(lines)

    if command == "wallpaper.list":
        active = data.get("current", {})
        lines = [
            f"Current Wallpaper: type={active.get('type')} value={active.get('value')} blur={active.get('blur')} scrim={active.get('scrim')}",
            "Lumen Matrix 01 Presets:",
        ]
        for p in data["presets"]:
            mark = "*" if active.get("type") == "preset" and active.get("value") == p["id"] else " "
            accent = p.get("accent", "")
            lines.append(f" {mark} {p['id']:<20} ({p['tone']:<5}) [{accent}] {p['name']}")
        return "\n".join(lines)

    if command == "icon.spec":
        c = data["canvas"]
        lines = [
            f"Bootly Icon Specification: {data['designSystem']} ({data['specVersion']})",
            f"  Storage:  {data['storage']['directory']} (pattern: {data['storage']['urlPattern']})",
            f"  Canvas:   viewBox=\"{c['viewBox']}\", safe area {c['safeArea']}, stroke={c['strokeWidth']} (detail {c['detailStrokeWidth']}), dots r={c['dotRadius']}, max {c['maxBytes']} B",
            f"  Elements: {', '.join(data['allowlist']['elements'])}",
            f"  Colors:   {', '.join(data['allowlist']['colors'])}",
            f"  Tone:     {', '.join(data['classes']['tone'])}",
            f"  Kinetic:  {', '.join(data['classes']['kinetic'])}",
            "  Examples:",
        ]
        for ex in data["examples"]:
            lines.append(f"    - {ex['id']}: {ex['title']} ({ex['motif']})")
        lines.append("  Tip: run `bootly icon spec --json` for full machine-readable rules and canonical SVG XML.")
        return "\n".join(lines)

    if command == "icon.validate":
        hooks = ", ".join(data.get("kineticHooks") or []) or "none"
        lines = [
            f"SVG Valid: {data['path']} ({data['bytes']} B, {data['elementCount']} primitives, {data['accentCount']} accent, hooks: {hooks})"
        ]
        for w in data.get("warnings", []):
            lines.append(f"  Warning: {w}")
        return "\n".join(lines)

    if command == "icon.audit":
        cnt = data["counts"]
        status_str = "PASS" if data["passed"] else "ISSUES FOUND"
        lines = [
            f"Icon Audit ({status_str}) — {cnt['total']} sites:",
            f"  Breakdown: {cnt['svg']} svg, {cnt['imageLocal']} image(local), {cnt['imageRemote']} image(remote), {cnt['iconify']} iconify, {cnt['text']} text",
            f"  SVG Glyphs: {data['svgValidCount']} valid, {data['svgInvalidCount']} invalid, {data['svgWarningCount']} with warnings",
            f"  Local Images: {data['localOk']} ok, {data['missingLocalCount']} missing, {data['remoteCount']} remote",
        ]
        for bad in data.get("svgInvalid", []):
            lines.append(f"  Invalid SVG [{bad['id']}] {bad['path']}: {'; '.join(bad['errors'])}")
        for miss in data.get("missingLocal", []):
            lines.append(f"  Missing file [{miss['id']}] {miss['path']}")
        return "\n".join(lines)

    if command == "search.list":
        lines = [f"Search Engines (default: {data['defaultEngineId']}):"]
        for e in data["engines"]:
            mark = "*" if e["id"] == data["defaultEngineId"] else " "
            sc = f" [{e['shortcut']}]" if e.get("shortcut") else ""
            lines.append(f" {mark} {e['id']:<14} {e['title']}{sc} -> {e['urlTemplate']}")
        return "\n".join(lines)

    if command == "backup.list":
        bks = data["backups"]
        if not bks:
            return "No backups found."
        lines = [f"Backups ({len(bks)}):"]
        for b in bks:
            lines.append(f"  {b['filename']:<40} {b['bytes']:>8} B  {b['modifiedAt']}")
        return "\n".join(lines)

    return json.dumps(data, indent=2, ensure_ascii=False)


# ---------------------------------------------------------------------------
# Global Option Pre-Extractor & Argparse Builder
# ---------------------------------------------------------------------------

GLOBAL_BOOL_FLAGS = {
    "--json": "json_output",
    "--dry-run": "dry_run",
    "--no-backup": "no_backup",
    "--quiet": "quiet",
    "-q": "quiet",
    "--version": "show_version",
}
GLOBAL_VALUE_FLAGS = {
    "--data": "data",
    "--data-dir": "data",
    "--uploads": "uploads",
}


def extract_global_flags(argv: Sequence[str]) -> Tuple[Dict[str, Any], List[str]]:
    """Extract global flags regardless of whether they appear before or after subcommands."""
    opts: Dict[str, Any] = {
        "json_output": False,
        "dry_run": False,
        "no_backup": False,
        "quiet": False,
        "show_version": False,
        "data": None,
        "uploads": None,
    }
    remaining: List[str] = []
    i = 0
    n = len(argv)
    while i < n:
        tok = argv[i]
        if tok == "--":
            remaining.extend(argv[i:])
            break
        if tok in GLOBAL_BOOL_FLAGS:
            opts[GLOBAL_BOOL_FLAGS[tok]] = True
            i += 1
            continue
        if tok in GLOBAL_VALUE_FLAGS:
            if i + 1 >= n:
                raise BootlyError(
                    f"Option '{tok}' requires a value.",
                    code="USAGE_ERROR",
                    exit_code=EXIT_USAGE,
                )
            opts[GLOBAL_VALUE_FLAGS[tok]] = argv[i + 1]
            i += 2
            continue
        matched_eq = False
        for flag, key in GLOBAL_VALUE_FLAGS.items():
            if tok.startswith(flag + "="):
                opts[key] = tok[len(flag) + 1 :]
                matched_eq = True
                break
        if matched_eq:
            i += 1
            continue
        remaining.append(tok)
        i += 1
    return opts, remaining


class _BootlyArgumentParser(argparse.ArgumentParser):
    def error(self, message: str) -> None:
        raise BootlyError(message, code="USAGE_ERROR", exit_code=EXIT_USAGE)


def build_parser() -> argparse.ArgumentParser:
    parser = _BootlyArgumentParser(
        prog="bootly",
        description="Bootly — Agent-First CLI for spatial personal navigation data & uploads.",
        epilog=(
            "Global flags (accepted anywhere): --data <path>, --uploads <path>, "
            "--json, --dry-run, --no-backup, --quiet, --version"
        ),
    )
    sub = parser.add_subparsers(dest="domain")

    # status / stats
    sub.add_parser("status", aliases=["stats"], help="Show resolved paths, counts, and health.")

    # validate
    p_val = sub.add_parser("validate", help="Validate bootly.json schema and referential integrity.")
    p_val.add_argument("--check-files", action="store_true", help="Verify local /uploads/* files exist on disk.")
    p_val.add_argument("--strict", action="store_true", help="Report duplicate URLs and orphaned upload files.")

    # export
    p_exp = sub.add_parser("export", help="Export normalized bootly.json to stdout or file.")
    p_exp.add_argument("--out", "-o", help="Destination file path (defaults to stdout).")

    # site
    p_site = sub.add_parser("site", help="Manage navigation sites.")
    s_site = p_site.add_subparsers(dest="action")

    p_sl = s_site.add_parser("list", help="List sites.")
    p_sl.add_argument("--group", help="Filter by group ID or title.")
    p_sl.add_argument("--query", "-Q", help="Substring search across title, description, url, tags.")
    p_sl.add_argument("--tag", help="Filter by tag.")
    p_sl.add_argument("--lan-only", action="store_true", help="Only show LAN-only sites.")
    p_sl.add_argument("--has-lan", action="store_true", help="Only show sites with a LAN URL.")

    p_ss = s_site.add_parser("search", help="Search sites by query.")
    p_ss.add_argument("query", help="Search query string.")

    p_sg = s_site.add_parser("get", help="Get full site details by ID or unique title.")
    p_sg.add_argument("id", help="Site ID or unique title.")

    p_sa = s_site.add_parser("add", help="Add a new site.")
    p_sa.add_argument("--group", required=True, help="Target group ID or title.")
    p_sa.add_argument("--title", required=True, help="Site display title.")
    p_sa.add_argument("--url", required=True, help="Primary HTTP(S) URL.")
    p_sa.add_argument("--id", help="Optional explicit slug ID.")
    p_sa.add_argument("--lan-url", help="Optional LAN HTTP(S) URL.")
    p_sa.add_argument("--lan-only", action="store_true", help="Mark site as LAN-only.")
    p_sa.add_argument("--desc", default="", help="Site description.")
    p_sa.add_argument("--icon-type", choices=VALID_ICON_TYPES, help="Icon type.")
    p_sa.add_argument("--icon", help="Icon value (URL, /uploads/..., local file, iconify:..., text:...).")
    p_sa.add_argument("--svg-file", help="Path to a Lumen Matrix SVG glyph file (or '-' for stdin).")
    p_sa.add_argument("--svg-inline", help="Inline Lumen Matrix SVG XML string.")
    p_sa.add_argument("--brand-color", help="Optional 6-digit hex brand color (#RRGGBB) for tile hover resonance (auto-detected from SVG if omitted).")
    p_sa.add_argument("--strict", action="store_true", help="Promote SVG quality warnings to validation errors.")
    p_sa.add_argument("--icon-bg", help="Optional CSS hex or rgba() icon background.")
    p_sa.add_argument("--plate", "--icon-plate", dest="plate", choices=VALID_ICON_PLATES, help="Icon backing plate.")
    p_sa.add_argument("--fetch-icon", action="store_true", help="Auto-fetch favicon from --url into uploads/icons/.")
    p_sa.add_argument("--allow-private", action="store_true", help="Allow private/local IPs when fetching icon.")
    p_sa.add_argument("--tags", help="Comma-separated tags.")
    p_sa.add_argument("--open-in-new-tab", "--open-new-tab", dest="open_in_new_tab", help="true|false (default true).")
    p_sa.add_argument("--same-tab", action="store_true", help="Shortcut for --open-in-new-tab false.")
    p_sa.add_argument("--pin", action="store_true", help="Also pin site to dock.")
    p_sa.add_argument("--index", type=int, help="Insert at 0-based order index within group.")
    p_sa.add_argument("--force", action="store_true", help="Overwrite if an explicit --id already exists.")

    p_su = s_site.add_parser("update", help="Update an existing site.")
    p_su.add_argument("id", help="Site ID or unique title.")
    p_su.add_argument("--title", help="New title.")
    p_su.add_argument("--url", help="New primary URL.")
    p_su.add_argument("--lan-url", help="New LAN URL.")
    p_su.add_argument("--clear-lan-url", action="store_true", help="Clear lanUrl to null.")
    p_su.add_argument("--lan-only", help="Set lanOnly true|false.")
    p_su.add_argument("--desc", help="New description.")
    p_su.add_argument("--group", help="Move to another group.")
    p_su.add_argument("--icon-type", choices=VALID_ICON_TYPES, help="New icon type.")
    p_su.add_argument("--icon", help="New icon value.")
    p_su.add_argument("--svg-file", help="Path to a Lumen Matrix SVG glyph file (or '-' for stdin).")
    p_su.add_argument("--svg-inline", help="Inline Lumen Matrix SVG XML string.")
    p_su.add_argument("--brand-color", help="New 6-digit hex brand color (#RRGGBB) for tile hover resonance.")
    p_su.add_argument("--clear-brand-color", action="store_true", help="Remove icon.color brand tint.")
    p_su.add_argument("--strict", action="store_true", help="Promote SVG quality warnings to validation errors.")
    p_su.add_argument("--icon-bg", help="New icon background color.")
    p_su.add_argument("--clear-icon-bg", action="store_true", help="Clear icon.bg to null.")
    p_su.add_argument("--plate", "--icon-plate", dest="plate", choices=VALID_ICON_PLATES, help="New icon backing plate.")
    p_su.add_argument("--fetch-icon", action="store_true", help="Fetch favicon from site's URL.")
    p_su.add_argument("--allow-private", action="store_true", help="Allow private/local IPs when fetching icon.")
    p_su.add_argument("--tags", help="Comma-separated tags (replaces existing tags).")
    p_su.add_argument("--clear-tags", action="store_true", help="Clear all tags.")
    p_su.add_argument("--open-in-new-tab", "--open-new-tab", dest="open_in_new_tab", help="true|false.")

    p_srm = s_site.add_parser("rm", help="Remove a site (and unpin from dock).")
    p_srm.add_argument("id", help="Site ID or unique title.")
    p_srm.add_argument("--force", action="store_true", help="Do not fail if site does not exist.")

    p_smv = s_site.add_parser("move", help="Move site to another group and/or position.")
    p_smv.add_argument("id", help="Site ID or unique title.")
    p_smv.add_argument("--group", help="Destination group ID or title (defaults to current group).")
    p_smv.add_argument("--index", type=int, help="0-based index within destination group.")

    p_sro = s_site.add_parser("reorder", help="Reorder sites within a group.")
    p_sro.add_argument("--group", required=True, help="Group ID or title.")
    p_sro.add_argument("ids", nargs="+", help="Site IDs in desired order.")

    # group
    p_grp = sub.add_parser("group", help="Manage category groups.")
    s_grp = p_grp.add_subparsers(dest="action")

    s_grp.add_parser("list", help="List all groups.")

    p_ga = s_grp.add_parser("add", help="Add a category group.")
    p_ga.add_argument("--title", required=True, help="Group display title.")
    p_ga.add_argument("--id", help="Optional explicit slug ID.")
    p_ga.add_argument("--icon", default="folder", help="Lucide or Iconify icon name.")
    p_ga.add_argument("--desc", default="", help="Optional description.")
    p_ga.add_argument("--index", type=int, help="Optional 0-based order index.")

    p_gu = s_grp.add_parser("update", help="Update a group.")
    p_gu.add_argument("id", help="Group ID or title.")
    p_gu.add_argument("--title", help="New title.")
    p_gu.add_argument("--icon", help="New icon.")
    p_gu.add_argument("--desc", help="New description.")

    p_grm = s_grp.add_parser("rm", help="Remove a group.")
    p_grm.add_argument("id", help="Group ID or title.")
    p_grm.add_argument("--move-to", help="Reassign contained sites to this group ID/title.")
    p_grm.add_argument("--cascade", action="store_true", help="Delete contained sites as well.")
    p_grm.add_argument("--force", action="store_true", help="Alias for --cascade when removing non-empty group.")

    p_gro = s_grp.add_parser("reorder", help="Reorder groups.")
    p_gro.add_argument("ids", nargs="+", help="Group IDs in desired order.")

    # dock
    p_dock = sub.add_parser("dock", help="Manage pinned dock sites.")
    s_dock = p_dock.add_subparsers(dest="action")

    s_dock.add_parser("list", help="List pinned dock sites.")

    p_dp = s_dock.add_parser("pin", help="Pin a site to the dock.")
    p_dp.add_argument("site_id", help="Site ID or unique title.")
    p_dp.add_argument("--index", type=int, help="Optional 0-based position in dock.")

    p_du = s_dock.add_parser("unpin", help="Unpin a site from the dock.")
    p_du.add_argument("site_id", help="Site ID or unique title.")

    p_dr = s_dock.add_parser("reorder", aliases=["set"], help="Set/reorder pinned dock site IDs.")
    p_dr.add_argument("ids", nargs="*", help="Ordered site IDs for the dock.")

    # wallpaper
    p_wp = sub.add_parser("wallpaper", help="Manage default wallpaper.")
    s_wp = p_wp.add_subparsers(dest="action")

    s_wp.add_parser("list", aliases=["presets"], help="List canonical wallpaper presets.")
    s_wp.add_parser("get", help="Get active wallpaper configuration.")

    p_wps = s_wp.add_parser("set", help="Set default wallpaper or Lumen Matrix instrument surface preset.")
    p_wps.add_argument("target", nargs="?", help="Optional positional preset ID, URL, or local image path.")
    p_wps.add_argument("--preset", help="Canonical Lumen Matrix preset ID (or legacy alias).")
    p_wps.add_argument("--type", dest="wp_type", choices=VALID_WALLPAPER_TYPES, help="Wallpaper type.")
    p_wps.add_argument("--value", help="Preset ID, HTTP(S) URL, /uploads/... path, or local file path.")
    p_wps.add_argument("--blur", type=float, help="Blur radius in px (0..40).")
    p_wps.add_argument("--scrim", "--dim", dest="scrim", type=float, help="Scrim opacity (0..0.85).")

    # appearance
    p_app = sub.add_parser("appearance", help="Get/update appearance defaults.")
    s_app = p_app.add_subparsers(dest="action")

    s_app.add_parser("get", help="Get appearance defaults.")
    p_aps = s_app.add_parser("set", help="Update appearance defaults.")
    p_aps.add_argument("--view-mode", choices=VALID_VIEW_MODES)
    p_aps.add_argument("--density", choices=VALID_DENSITIES)
    p_aps.add_argument("--theme", "--theme-tone", dest="theme_tone", choices=VALID_THEME_TONES)
    p_aps.add_argument("--clock-show")
    p_aps.add_argument("--clock-seconds")
    p_aps.add_argument("--format-24h")
    p_aps.add_argument("--dock-show", "--show-dock", dest="show_dock")
    p_aps.add_argument("--network-toggle", "--show-network-toggle", dest="show_network_toggle")
    p_aps.add_argument("--open-in-new-tab", "--open-new-tab", dest="open_in_new_tab")

    # meta
    p_meta = sub.add_parser("meta", help="Get/update site metadata.")
    s_meta = p_meta.add_subparsers(dest="action")

    s_meta.add_parser("get", help="Get site metadata.")
    p_ms = s_meta.add_parser("set", help="Update site metadata.")
    p_ms.add_argument("--title")
    p_ms.add_argument("--brand")
    p_ms.add_argument("--subtitle")
    p_ms.add_argument("--description", "--desc", dest="description")
    p_ms.add_argument("--footer")
    p_ms.add_argument("--favicon")
    p_ms.add_argument("--clear-favicon", action="store_true")

    # search
    p_sch = sub.add_parser("search", help="Manage search engines.")
    s_sch = p_sch.add_subparsers(dest="action")

    s_sch.add_parser("list", help="List configured search engines.")

    p_scha = s_sch.add_parser("add", help="Add a search engine.")
    p_scha.add_argument("--id", required=True)
    p_scha.add_argument("--title", required=True)
    p_scha.add_argument("--url-template", required=True, help="HTTP(S) URL template containing '%s'.")
    p_scha.add_argument("--shortcut")
    p_scha.add_argument("--icon-type", choices=VALID_ICON_TYPES)
    p_scha.add_argument("--icon")

    p_schu = s_sch.add_parser("update", help="Update a search engine.")
    p_schu.add_argument("id")
    p_schu.add_argument("--title")
    p_schu.add_argument("--url-template")
    p_schu.add_argument("--shortcut")
    p_schu.add_argument("--icon-type", choices=VALID_ICON_TYPES)
    p_schu.add_argument("--icon")

    p_schr = s_sch.add_parser("rm", help="Remove a search engine.")
    p_schr.add_argument("id")
    p_schr.add_argument("--new-default", help="Reassign default engine before deleting current default.")

    p_schd = s_sch.add_parser("default", help="Set default search engine.")
    p_schd.add_argument("id")

    # icon
    p_ico = sub.add_parser("icon", help="Author, validate, fetch, assign, or audit site icons.")
    s_ico = p_ico.add_subparsers(dest="action")

    s_ico.add_parser("spec", help="Print the canonical Lumen Matrix 01 SVG icon specification and examples.")

    p_icv = s_ico.add_parser("validate", help="Validate an SVG file (or '-' for stdin) against Lumen Matrix 01 rules.")
    p_icv.add_argument("path", help="Path to SVG file, or '-' to read SVG XML from stdin.")
    p_icv.add_argument("--strict", action="store_true", help="Promote SVG quality warnings to validation errors.")

    p_icf = s_ico.add_parser("fetch", help="Fetch favicon from URL (or site ID) into uploads/icons/.")
    p_icf.add_argument("target", help="HTTP(S) URL or existing site ID.")
    p_icf.add_argument("--site", "--apply", dest="site_id", help="Apply fetched icon to this site ID.")
    p_icf.add_argument("--allow-private", action="store_true", help="Disable private-IP SSRF guard.")

    p_ics = s_ico.add_parser(
        "set",
        help="Set icon on a site from --svg-file, --svg-inline, local file, URL, iconify:..., or text:...",
    )
    p_ics.add_argument("site_id", help="Site ID or unique title.")
    p_ics.add_argument("source", nargs="?", help="Icon source (URL, local file, iconify:..., text:...).")
    p_ics.add_argument("--svg-file", help="Path to a Lumen Matrix SVG glyph file (or '-' for stdin).")
    p_ics.add_argument("--svg-inline", help="Inline Lumen Matrix SVG XML string.")
    p_ics.add_argument("--brand-color", help="Optional 6-digit hex brand color (#RRGGBB) (auto-detected from SVG if omitted).")
    p_ics.add_argument("--strict", action="store_true", help="Promote SVG quality warnings to validation errors.")
    p_ics.add_argument("--icon-type", choices=VALID_ICON_TYPES)
    p_ics.add_argument("--plate", "--icon-plate", dest="plate", choices=VALID_ICON_PLATES)
    p_ics.add_argument("--bg", "--icon-bg", dest="icon_bg")

    p_ica = s_ico.add_parser("audit", help="Audit all site icons and validate every referenced SVG glyph on disk.")
    p_ica.add_argument("--strict", action="store_true", help="Promote SVG quality warnings to validation errors.")

    # backup
    p_bk = sub.add_parser("backup", help="List, create, or restore rolling backups.")
    s_bk = p_bk.add_subparsers(dest="action")

    s_bk.add_parser("list", help="List backups.")
    p_bkc = s_bk.add_parser("create", help="Create a backup snapshot now.")
    p_bkc.add_argument("--label", help="Optional short label.")
    p_bkr = s_bk.add_parser("restore", help="Restore a backup snapshot atomically.")
    p_bkr.add_argument("filename", help="Backup filename from `bootly backup list`.")

    # migrate-sunpanel
    p_mig = sub.add_parser("migrate-sunpanel", help="Migrate Sun-Panel exported JSON or SQLite DB into Bootly.")
    p_mig.add_argument("source", nargs="?", help="Path to exported_data.json or database.db.")
    p_mig.add_argument("--input", dest="input_path", help="Alternative flag for source path.")
    p_mig.add_argument("--uploads-src", "--uploads-dir", dest="uploads_src", required=True, help="Path to Sun-Panel uploads directory.")
    p_mig.add_argument("--keep-empty-groups", action="store_true", help="Keep empty groups (e.g. legacy APP).")
    p_mig.add_argument("--no-decode-data-uris", action="store_true", help="Do not decode inline base64 data URI icons.")
    p_mig.add_argument("--dock-top", type=int, default=7, help="Number of quick-links items to pin to dock (default 7).")

    # sync
    p_sync = sub.add_parser("sync", help="Synchronize data/uploads with remote server over SSH/SCP.")
    s_sync = p_sync.add_subparsers(dest="action")

    for sync_act in ("pull", "push"):
        ps = s_sync.add_parser(sync_act, help=f"{sync_act.capitalize()} live data/uploads via SSH/SCP.")
        ps.add_argument("--host", help="SSH host (defaults to DEPLOY_SSH_HOST in env or .env.deploy.local).")
        ps.add_argument("--port", help="SSH port (defaults to DEPLOY_SSH_PORT or 22).")
        ps.add_argument("--user", help="SSH user (defaults to DEPLOY_SSH_USER in env or .env.deploy.local).")
        ps.add_argument("--remote-dir", help="Remote shared directory path.")
        ps.add_argument("--identity", help="Optional SSH private key path.")
        ps.add_argument("--skip-uploads", action="store_true", help="Only sync bootly.json, skip uploads/.")

    return parser


# ---------------------------------------------------------------------------
# Dispatcher
# ---------------------------------------------------------------------------


def dispatch(
    args: argparse.Namespace,
    data_path: pathlib.Path,
    uploads_dir: pathlib.Path,
    dry_run: bool,
    no_backup: bool,
) -> Tuple[str, Any, List[str]]:
    domain = args.domain
    action = getattr(args, "action", None)
    warnings: List[str] = []

    if domain in ("status", "stats"):
        doc = load_document(data_path)
        res = compute_stats(doc, data_path, uploads_dir)
        return (domain, res, res.get("warnings", []))

    if domain == "validate":
        doc = load_document(data_path)
        errors, warns = validate_document(
            doc,
            uploads_dir=uploads_dir,
            check_files=bool(args.check_files),
            strict=bool(args.strict),
        )
        if errors:
            raise BootlyError(
                f"Validation failed with {len(errors)} error(s).",
                code="VALIDATION_ERROR",
                exit_code=EXIT_VALIDATION,
                details=errors,
            )
        return (
            "validate",
            {
                "valid": True,
                "dataPath": str(data_path),
                "uploadsDir": str(uploads_dir),
                "checkFiles": bool(args.check_files),
                "strict": bool(args.strict),
                "groups": len(doc["groups"]),
                "items": len(doc["items"]),
                "dock": len(doc["dock"]),
                "warnings": warns,
            },
            warns,
        )

    if domain == "export":
        doc = load_document(data_path)
        errors, warns = validate_document(doc, uploads_dir=uploads_dir, check_files=False)
        if errors:
            raise BootlyError(
                f"Document is invalid ({len(errors)} error(s)).",
                code="VALIDATION_ERROR",
                exit_code=EXIT_VALIDATION,
                details=errors,
            )
        if args.out:
            out_path = pathlib.Path(args.out).expanduser().resolve()
            if not dry_run:
                atomic_write_json(out_path, doc)
            return ("export", {"exportedTo": str(out_path), "items": len(doc["items"]), "dryRun": dry_run}, warns)
        return ("export", doc, warns)

    if domain == "migrate-sunpanel":
        src = args.input_path or args.source
        if not src:
            raise BootlyError(
                "Missing Sun-Panel input path. Provide positional <exported_data.json|database.db> or --input.",
                code="USAGE_ERROR",
                exit_code=EXIT_USAGE,
            )
        res = migrate_sunpanel(
            source_path=pathlib.Path(src).expanduser().resolve(),
            uploads_src=pathlib.Path(args.uploads_src).expanduser().resolve(),
            data_path=data_path,
            uploads_dst=uploads_dir,
            keep_empty_groups=bool(args.keep_empty_groups),
            decode_data_uris=not bool(args.no_decode_data_uris),
            dock_top=int(args.dock_top),
            dry_run=dry_run,
            no_backup=no_backup,
        )
        return ("migrate-sunpanel", res, res.get("warnings", []))

    if domain == "sync":
        if action == "pull":
            res = cmd_sync_pull(args, data_path, uploads_dir, dry_run=dry_run, no_backup=no_backup)
            return ("sync.pull", res, res.get("warnings", []))
        if action == "push":
            res = cmd_sync_push(args, data_path, uploads_dir, dry_run=dry_run)
            return ("sync.push", res, res.get("warnings", []))
        raise BootlyError("Specify `sync pull` or `sync push`.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- SITE ----------------
    if domain == "site":
        if action in ("list", "search"):
            doc = load_document(data_path)
            items = list(doc["items"])
            if action == "list":
                if args.group:
                    grp = find_group(doc, args.group)
                    items = [i for i in items if i["groupId"] == grp["id"]]
                if args.lan_only:
                    items = [i for i in items if i.get("lanOnly")]
                if args.has_lan:
                    items = [i for i in items if i.get("lanUrl")]
                if args.tag:
                    tag_low = args.tag.strip().lower()
                    items = [i for i in items if tag_low in [t.lower() for t in i.get("tags", [])]]
                query = args.query
            else:
                query = args.query
            if query:
                q = query.strip().lower()
                items = [
                    i
                    for i in items
                    if q in i["title"].lower()
                    or q in i.get("description", "").lower()
                    or q in i["url"].lower()
                    or q in (i.get("lanUrl") or "").lower()
                    or q in i["id"].lower()
                    or any(q in t.lower() for t in i.get("tags", []))
                ]
            return (f"site.{action}", {"count": len(items), "items": items}, warnings)

        if action == "get":
            doc = load_document(data_path)
            site = find_site(doc, args.id)
            grp = next((g for g in doc["groups"] if g["id"] == site["groupId"]), None)
            return (
                "site.get",
                {
                    "site": site,
                    "group": grp,
                    "pinned": site["id"] in doc.get("dock", []),
                },
                warnings,
            )

        if action == "add":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                grp = find_group(doc, args.group)
                existing_ids = {i["id"] for i in doc["items"]}
                if args.id:
                    sid = args.id.strip()
                    if not SLUG_RE.match(sid):
                        raise BootlyError(f"Invalid site slug ID: '{sid}'", code="VALIDATION_ERROR", exit_code=EXIT_VALIDATION)
                    if sid in existing_ids:
                        if args.force:
                            doc["items"] = [i for i in doc["items"] if i["id"] != sid]
                        else:
                            raise BootlyError(
                                f"Site ID '{sid}' already exists. Pass --force to overwrite.",
                                code="CONFLICT",
                                exit_code=EXIT_CONFLICT,
                            )
                else:
                    sid = _generate_host_aware_slug(args.title, args.url, False, set(existing_ids))

                has_svg_flag = args.svg_file is not None or args.svg_inline is not None
                if has_svg_flag and (
                    args.fetch_icon
                    or args.icon is not None
                    or (args.icon_type is not None and args.icon_type != "svg")
                ):
                    raise BootlyError(
                        "Cannot combine --svg-file/--svg-inline with --fetch-icon, --icon, or non-svg --icon-type.",
                        code="USAGE_ERROR",
                        exit_code=EXIT_USAGE,
                    )

                pending_svg: Optional[str] = None
                svg_validation: Optional[Dict[str, Any]] = None
                explicit_brand_color = _validate_brand_color_arg(args.brand_color)
                if has_svg_flag:
                    svg_text, _ = read_svg_input(args.svg_file, args.svg_inline)
                    icon_obj, svg_validation, pending_svg = prepare_lumen_svg_glyph(
                        sid,
                        svg_text,
                        strict=bool(args.strict),
                        brand_color=explicit_brand_color,
                    )
                    warnings.extend(svg_validation["warnings"])
                elif args.fetch_icon:
                    fetched = fetch_icon_to_uploads(
                        args.url,
                        uploads_dir,
                        allow_private=bool(args.allow_private),
                        dry_run=dry_run,
                    )
                    icon_obj = {
                        "type": "image",
                        "value": fetched["uploadPath"],
                        "bg": args.icon_bg if args.icon_bg else None,
                        "plate": args.plate or "pearl",
                    }
                    if explicit_brand_color is not None:
                        icon_obj["color"] = explicit_brand_color
                else:
                    icon_obj = parse_icon_spec(
                        args.icon_type,
                        args.icon,
                        args.icon_bg,
                        args.plate,
                        uploads_dir,
                        args.title,
                        dry_run=dry_run,
                    )
                    if explicit_brand_color is not None:
                        icon_obj["color"] = explicit_brand_color

                if args.same_tab:
                    open_new = False
                elif args.open_in_new_tab is not None:
                    open_new = parse_bool_str(args.open_in_new_tab)
                else:
                    open_new = True

                tags: List[str] = []
                if args.tags:
                    for raw_t in args.tags.split(","):
                        t = raw_t.strip().lower()
                        if t and t not in tags:
                            tags.append(t)

                lan_url = args.lan_url.strip() if args.lan_url else None
                lan_only = bool(args.lan_only) or bool(lan_url and lan_url.rstrip("/") == args.url.strip().rstrip("/"))

                group_items = [i for i in doc["items"] if i["groupId"] == grp["id"]]
                group_items.sort(key=lambda i: (i["order"], i["id"]))
                insert_idx = len(group_items) if args.index is None else max(0, min(args.index, len(group_items)))

                new_item: Dict[str, Any] = {
                    "id": sid,
                    "groupId": grp["id"],
                    "title": args.title.strip(),
                    "url": args.url.strip(),
                    "lanUrl": lan_url,
                    "lanOnly": lan_only,
                    "description": args.desc.strip(),
                    "icon": icon_obj,
                    "openInNewTab": open_new,
                    "tags": tags,
                    "order": insert_idx,
                }
                group_items.insert(insert_idx, new_item)
                for idx, it in enumerate(group_items):
                    it["order"] = idx
                doc["items"].append(new_item)
                normalize_item_orders(doc, grp["id"])

                if args.pin and sid not in doc["dock"]:
                    if len(doc["dock"]) >= 12:
                        raise BootlyError("Dock is full (max 12 items).", code="VALIDATION_ERROR", exit_code=EXIT_VALIDATION)
                    doc["dock"].append(sid)

                if pending_svg is not None:
                    doc["updatedAt"] = utc_now_iso()
                    pre_errors, _ = validate_document(doc, uploads_dir=uploads_dir, check_files=False)
                    if pre_errors:
                        raise BootlyError(
                            f"Validation failed ({len(pre_errors)} error(s)); no changes written.",
                            code="VALIDATION_ERROR",
                            exit_code=EXIT_VALIDATION,
                            details=pre_errors,
                        )
                    write_lumen_svg_glyph(sid, pending_svg, uploads_dir, dry_run=dry_run)

                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                result_payload: Dict[str, Any] = {
                    "site": new_item,
                    "pinned": sid in doc["dock"],
                    "backup": backup,
                    "dryRun": dry_run,
                }
                if svg_validation is not None:
                    result_payload["svgValidation"] = svg_validation
                return ("site.add", result_payload, warnings)

        if action == "update":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                site = find_site(doc, args.id)
                old_gid = site["groupId"]

                if args.title is not None:
                    site["title"] = args.title.strip()
                if args.url is not None:
                    site["url"] = args.url.strip()
                if args.clear_lan_url:
                    site["lanUrl"] = None
                elif args.lan_url is not None:
                    site["lanUrl"] = args.lan_url.strip() or None
                if args.lan_only is not None:
                    site["lanOnly"] = parse_bool_str(args.lan_only)
                if args.desc is not None:
                    site["description"] = args.desc.strip()
                if args.group is not None:
                    new_grp = find_group(doc, args.group)
                    if new_grp["id"] != old_gid:
                        site["groupId"] = new_grp["id"]
                        site["order"] = sum(1 for i in doc["items"] if i["groupId"] == new_grp["id"])
                has_svg_flag = args.svg_file is not None or args.svg_inline is not None
                if has_svg_flag and (
                    args.fetch_icon
                    or args.icon is not None
                    or (args.icon_type is not None and args.icon_type != "svg")
                ):
                    raise BootlyError(
                        "Cannot combine --svg-file/--svg-inline with --fetch-icon, --icon, or non-svg --icon-type.",
                        code="USAGE_ERROR",
                        exit_code=EXIT_USAGE,
                    )

                pending_svg_upd: Optional[str] = None
                svg_validation_upd: Optional[Dict[str, Any]] = None
                explicit_brand_upd = _validate_brand_color_arg(args.brand_color)
                if has_svg_flag:
                    svg_text, _ = read_svg_input(args.svg_file, args.svg_inline)
                    icon_obj_upd, svg_validation_upd, pending_svg_upd = prepare_lumen_svg_glyph(
                        site["id"],
                        svg_text,
                        strict=bool(args.strict),
                        brand_color=explicit_brand_upd,
                    )
                    if args.clear_brand_color:
                        icon_obj_upd.pop("color", None)
                    site["icon"] = icon_obj_upd
                    warnings.extend(svg_validation_upd["warnings"])
                elif args.fetch_icon:
                    fetched = fetch_icon_to_uploads(
                        site["url"],
                        uploads_dir,
                        allow_private=bool(args.allow_private),
                        dry_run=dry_run,
                    )
                    site["icon"]["type"] = "image"
                    site["icon"]["value"] = fetched["uploadPath"]
                    if args.plate:
                        site["icon"]["plate"] = args.plate
                    elif site["icon"].get("plate") not in ("pearl", "full", "dark-glass"):
                        site["icon"]["plate"] = "pearl"
                    if args.clear_brand_color:
                        site["icon"].pop("color", None)
                    elif explicit_brand_upd is not None:
                        site["icon"]["color"] = explicit_brand_upd
                elif args.icon is not None or args.icon_type is not None:
                    parsed_ic = parse_icon_spec(
                        args.icon_type,
                        args.icon if args.icon is not None else site["icon"]["value"],
                        None if args.clear_icon_bg else (args.icon_bg if args.icon_bg is not None else site["icon"].get("bg")),
                        args.plate if args.plate is not None else None,
                        uploads_dir,
                        site["title"],
                        dry_run=dry_run,
                    )
                    if not args.clear_brand_color:
                        if explicit_brand_upd is not None:
                            parsed_ic["color"] = explicit_brand_upd
                        elif site["icon"].get("color") is not None:
                            parsed_ic["color"] = site["icon"]["color"]
                    site["icon"] = parsed_ic
                else:
                    if args.clear_icon_bg:
                        site["icon"]["bg"] = None
                    elif args.icon_bg is not None:
                        site["icon"]["bg"] = args.icon_bg
                    if args.plate is not None:
                        site["icon"]["plate"] = args.plate
                    if args.clear_brand_color:
                        site["icon"].pop("color", None)
                    elif explicit_brand_upd is not None:
                        site["icon"]["color"] = explicit_brand_upd
                if args.clear_tags:
                    site["tags"] = []
                elif args.tags is not None:
                    tags = []
                    for raw_t in args.tags.split(","):
                        t = raw_t.strip().lower()
                        if t and t not in tags:
                            tags.append(t)
                    site["tags"] = tags
                if args.open_in_new_tab is not None:
                    site["openInNewTab"] = parse_bool_str(args.open_in_new_tab)

                normalize_item_orders(doc, old_gid)
                if site["groupId"] != old_gid:
                    normalize_item_orders(doc, site["groupId"])

                if pending_svg_upd is not None:
                    doc["updatedAt"] = utc_now_iso()
                    pre_errors, _ = validate_document(doc, uploads_dir=uploads_dir, check_files=False)
                    if pre_errors:
                        raise BootlyError(
                            f"Validation failed ({len(pre_errors)} error(s)); no changes written.",
                            code="VALIDATION_ERROR",
                            exit_code=EXIT_VALIDATION,
                            details=pre_errors,
                        )
                    write_lumen_svg_glyph(site["id"], pending_svg_upd, uploads_dir, dry_run=dry_run)

                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                upd_payload: Dict[str, Any] = {"site": site, "backup": backup, "dryRun": dry_run}
                if svg_validation_upd is not None:
                    upd_payload["svgValidation"] = svg_validation_upd
                return ("site.update", upd_payload, warnings)

        if action == "rm":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                try:
                    site = find_site(doc, args.id)
                except BootlyError as exc:
                    if args.force and exc.exit_code == EXIT_NOT_FOUND:
                        return ("site.rm", {"removed": None, "alreadyAbsent": True, "dryRun": dry_run}, warnings)
                    raise
                sid = site["id"]
                gid = site["groupId"]
                doc["items"] = [i for i in doc["items"] if i["id"] != sid]
                unpinned = sid in doc["dock"]
                if unpinned:
                    doc["dock"] = [d for d in doc["dock"] if d != sid]
                normalize_item_orders(doc, gid)
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("site.rm", {"removed": site, "unpinnedFromDock": unpinned, "backup": backup, "dryRun": dry_run}, warnings)

        if action == "move":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                site = find_site(doc, args.id)
                old_gid = site["groupId"]
                dest_grp = find_group(doc, args.group) if args.group else find_group(doc, old_gid)
                dest_gid = dest_grp["id"]

                dest_items = [i for i in doc["items"] if i["groupId"] == dest_gid and i["id"] != site["id"]]
                dest_items.sort(key=lambda i: (i["order"], i["id"]))
                idx = len(dest_items) if args.index is None else max(0, min(args.index, len(dest_items)))
                site["groupId"] = dest_gid
                dest_items.insert(idx, site)
                for pos, it in enumerate(dest_items):
                    it["order"] = pos
                if old_gid != dest_gid:
                    normalize_item_orders(doc, old_gid)
                normalize_item_orders(doc, dest_gid)
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("site.move", {"site": site, "backup": backup, "dryRun": dry_run}, warnings)

        if action == "reorder":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                grp = find_group(doc, args.group)
                gid = grp["id"]
                group_items = {i["id"]: i for i in doc["items"] if i["groupId"] == gid}
                ordered: List[Dict[str, Any]] = []
                seen: set = set()
                for sid in args.ids:
                    if sid not in group_items:
                        raise BootlyError(
                            f"Site '{sid}' not found in group '{gid}'.",
                            code="NOT_FOUND",
                            exit_code=EXIT_NOT_FOUND,
                        )
                    if sid not in seen:
                        ordered.append(group_items[sid])
                        seen.add(sid)
                remaining = sorted([i for iid, i in group_items.items() if iid not in seen], key=lambda i: (i["order"], i["id"]))
                for idx, it in enumerate(ordered + remaining):
                    it["order"] = idx
                normalize_item_orders(doc, gid)
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return (
                    "site.reorder",
                    {"groupId": gid, "order": [i["id"] for i in ordered + remaining], "backup": backup, "dryRun": dry_run},
                    warnings,
                )

        raise BootlyError("Missing site subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- GROUP ----------------
    if domain == "group":
        if action == "list":
            doc = load_document(data_path)
            groups_out = []
            for g in sorted(doc["groups"], key=lambda x: (x["order"], x["id"])):
                cnt = sum(1 for i in doc["items"] if i["groupId"] == g["id"])
                groups_out.append({**g, "itemCount": cnt})
            return ("group.list", {"count": len(groups_out), "groups": groups_out}, warnings)

        if action == "add":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                existing_ids = {g["id"] for g in doc["groups"]}
                if args.id:
                    gid = args.id.strip()
                    if gid == "all" or not SLUG_RE.match(gid):
                        raise BootlyError(f"Invalid group slug ID: '{gid}'", code="VALIDATION_ERROR", exit_code=EXIT_VALIDATION)
                    if gid in existing_ids:
                        raise BootlyError(f"Group ID '{gid}' already exists.", code="CONFLICT", exit_code=EXIT_CONFLICT)
                else:
                    gid = unique_slug(args.title, existing_ids)
                ordered_groups = sorted(doc["groups"], key=lambda x: (x["order"], x["id"]))
                idx = len(ordered_groups) if args.index is None else max(0, min(args.index, len(ordered_groups)))
                new_grp = {
                    "id": gid,
                    "title": args.title.strip(),
                    "icon": args.icon.strip(),
                    "description": args.desc.strip(),
                    "order": idx,
                }
                ordered_groups.insert(idx, new_grp)
                for pos, g in enumerate(ordered_groups):
                    g["order"] = pos
                doc["groups"] = ordered_groups
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("group.add", {"group": new_grp, "backup": backup, "dryRun": dry_run}, warnings)

        if action == "update":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                grp = find_group(doc, args.id)
                if args.title is not None:
                    grp["title"] = args.title.strip()
                if args.icon is not None:
                    grp["icon"] = args.icon.strip()
                if args.desc is not None:
                    grp["description"] = args.desc.strip()
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("group.update", {"group": grp, "backup": backup, "dryRun": dry_run}, warnings)

        if action == "rm":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                grp = find_group(doc, args.id)
                gid = grp["id"]
                contained = [i for i in doc["items"] if i["groupId"] == gid]
                moved_count = 0
                deleted_items: List[str] = []

                if contained:
                    if args.move_to:
                        target_grp = find_group(doc, args.move_to)
                        if target_grp["id"] == gid:
                            raise BootlyError("--move-to cannot be the same group being removed.", code="CONFLICT", exit_code=EXIT_CONFLICT)
                        base_order = sum(1 for i in doc["items"] if i["groupId"] == target_grp["id"])
                        for offset, item in enumerate(sorted(contained, key=lambda x: (x["order"], x["id"]))):
                            item["groupId"] = target_grp["id"]
                            item["order"] = base_order + offset
                        moved_count = len(contained)
                        normalize_item_orders(doc, target_grp["id"])
                    elif args.cascade or args.force:
                        del_ids = {i["id"] for i in contained}
                        deleted_items = sorted(del_ids)
                        doc["items"] = [i for i in doc["items"] if i["id"] not in del_ids]
                        doc["dock"] = [d for d in doc["dock"] if d not in del_ids]
                    else:
                        raise BootlyError(
                            f"Group '{gid}' is not empty ({len(contained)} sites). Use --move-to <group> or --cascade/--force.",
                            code="CONFLICT",
                            exit_code=EXIT_CONFLICT,
                        )

                doc["groups"] = [g for g in doc["groups"] if g["id"] != gid]
                normalize_group_orders(doc)
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return (
                    "group.rm",
                    {
                        "removed": grp,
                        "movedItems": moved_count,
                        "deletedItems": deleted_items,
                        "backup": backup,
                        "dryRun": dry_run,
                    },
                    warnings,
                )

        if action == "reorder":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                by_id = {g["id"]: g for g in doc["groups"]}
                ordered: List[Dict[str, Any]] = []
                seen: set = set()
                for gid in args.ids:
                    if gid not in by_id:
                        raise BootlyError(f"Group not found: '{gid}'", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)
                    if gid not in seen:
                        ordered.append(by_id[gid])
                        seen.add(gid)
                remaining = sorted([g for gid, g in by_id.items() if gid not in seen], key=lambda g: (g["order"], g["id"]))
                final_groups = ordered + remaining
                for idx, g in enumerate(final_groups):
                    g["order"] = idx
                doc["groups"] = final_groups
                normalize_item_orders(doc)
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("group.reorder", {"order": [g["id"] for g in final_groups], "backup": backup, "dryRun": dry_run}, warnings)

        raise BootlyError("Missing group subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- DOCK ----------------
    if domain == "dock":
        if action == "list":
            doc = load_document(data_path)
            by_id = {i["id"]: i for i in doc["items"]}
            resolved = [by_id[did] for did in doc["dock"] if did in by_id]
            return ("dock.list", {"count": len(resolved), "ids": doc["dock"], "dock": resolved}, warnings)

        if action == "pin":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                site = find_site(doc, args.site_id)
                sid = site["id"]
                dock = [d for d in doc["dock"] if d != sid]
                if len(dock) >= 12:
                    raise BootlyError("Dock cannot exceed 12 pinned sites.", code="VALIDATION_ERROR", exit_code=EXIT_VALIDATION)
                idx = len(dock) if args.index is None else max(0, min(args.index, len(dock)))
                dock.insert(idx, sid)
                doc["dock"] = dock
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("dock.pin", {"dock": dock, "pinned": sid, "backup": backup, "dryRun": dry_run}, warnings)

        if action == "unpin":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                try:
                    sid = find_site(doc, args.site_id)["id"]
                except BootlyError:
                    sid = args.site_id
                if sid not in doc["dock"]:
                    raise BootlyError(f"Site '{sid}' is not pinned in dock.", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)
                doc["dock"] = [d for d in doc["dock"] if d != sid]
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("dock.unpin", {"dock": doc["dock"], "unpinned": sid, "backup": backup, "dryRun": dry_run}, warnings)

        if action in ("reorder", "set"):
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                item_ids = {i["id"] for i in doc["items"]}
                new_dock: List[str] = []
                for sid in args.ids:
                    if sid not in item_ids:
                        raise BootlyError(f"Site not found: '{sid}'", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)
                    if sid not in new_dock:
                        new_dock.append(sid)
                if len(new_dock) > 12:
                    raise BootlyError("Dock cannot exceed 12 pinned sites.", code="VALIDATION_ERROR", exit_code=EXIT_VALIDATION)
                doc["dock"] = new_dock
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("dock.reorder", {"dock": new_dock, "backup": backup, "dryRun": dry_run}, warnings)

        raise BootlyError("Missing dock subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- WALLPAPER ----------------
    if domain == "wallpaper":
        if action in ("list", "presets"):
            current = load_document(data_path)["appearance"]["wallpaper"] if data_path.is_file() else None
            return ("wallpaper.list", {"current": current, "presets": WALLPAPER_PRESETS}, warnings)

        if action == "get":
            doc = load_document(data_path)
            return ("wallpaper.get", {"wallpaper": doc["appearance"]["wallpaper"]}, warnings)

        if action == "set":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                wp = doc["appearance"]["wallpaper"]
                raw_val = args.value if args.value is not None else args.target
                wtype = args.wp_type

                if args.preset is not None:
                    if raw_val is not None or (wtype is not None and wtype != "preset"):
                        raise BootlyError(
                            "Cannot combine --preset with --value, positional target, or non-preset --type.",
                            code="USAGE_ERROR",
                            exit_code=EXIT_USAGE,
                        )
                    wtype = "preset"
                    raw_val = args.preset

                if raw_val is not None:
                    if wtype is None:
                        canonical_guess, _ = resolve_wallpaper_preset(raw_val)
                        if canonical_guess is not None:
                            wtype = "preset"
                        elif is_safe_http_url(raw_val):
                            wtype = "url"
                        elif raw_val.startswith("/uploads/") or pathlib.Path(raw_val).expanduser().is_file():
                            wtype = "upload"
                        else:
                            raise BootlyError(
                                f"Unrecognized wallpaper value '{raw_val}'. Specify --preset <id> or --type preset|url|upload.",
                                code="VALIDATION_ERROR",
                                exit_code=EXIT_VALIDATION,
                            )

                    if wtype == "preset":
                        canonical_id, was_legacy = resolve_wallpaper_preset(raw_val)
                        if canonical_id is None:
                            raise BootlyError(
                                f"Unknown wallpaper preset '{raw_val}'. Expected one of: {', '.join(VALID_WALLPAPER_PRESET_IDS)}.",
                                code="VALIDATION_ERROR",
                                exit_code=EXIT_VALIDATION,
                            )
                        if was_legacy:
                            warnings.append(
                                f"Legacy wallpaper preset '{raw_val}' resolved to canonical Lumen Matrix preset '{canonical_id}'."
                            )
                        raw_val = canonical_id
                    elif wtype == "upload" and not raw_val.startswith("/uploads/"):
                        src_file = pathlib.Path(raw_val).expanduser().resolve()
                        blob, ext = _validate_local_image_upload(
                            src_file,
                            max_bytes=MAX_WALLPAPER_BYTES,
                            kind="wallpaper",
                        )
                        digest = hashlib.sha256(blob).hexdigest()[:16]
                        rel = f"wallpapers/{digest}.{ext}"
                        dest = uploads_dir / rel
                        if not dry_run:
                            dest.parent.mkdir(parents=True, exist_ok=True)
                            shutil.copy2(str(src_file), str(dest))
                            if os.name != "nt":
                                try:
                                    os.chmod(str(dest), 0o644)
                                except OSError:
                                    pass
                        raw_val = f"/uploads/{rel}"

                    wp["type"] = wtype
                    wp["value"] = raw_val
                elif wtype is not None:
                    raise BootlyError("--type requires --value or positional value.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

                if args.blur is not None:
                    wp["blur"] = args.blur
                if args.scrim is not None:
                    wp["scrim"] = args.scrim

                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("wallpaper.set", {"wallpaper": wp, "backup": backup, "dryRun": dry_run}, warnings)

        raise BootlyError("Missing wallpaper subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- APPEARANCE ----------------
    if domain == "appearance":
        if action == "get":
            doc = load_document(data_path)
            return ("appearance.get", {"appearance": doc["appearance"]}, warnings)

        if action == "set":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                app = doc["appearance"]
                if args.view_mode is not None:
                    app["defaultViewMode"] = args.view_mode
                if args.density is not None:
                    app["defaultDensity"] = args.density
                if args.theme_tone is not None:
                    app["themeTone"] = args.theme_tone
                if args.clock_show is not None:
                    app["clock"]["show"] = parse_bool_str(args.clock_show)
                if args.clock_seconds is not None:
                    app["clock"]["showSeconds"] = parse_bool_str(args.clock_seconds)
                if args.format_24h is not None:
                    app["clock"]["format24h"] = parse_bool_str(args.format_24h)
                if args.show_dock is not None:
                    app["showDock"] = parse_bool_str(args.show_dock)
                if args.show_network_toggle is not None:
                    app["showNetworkToggle"] = parse_bool_str(args.show_network_toggle)
                if args.open_in_new_tab is not None:
                    app["openInNewTab"] = parse_bool_str(args.open_in_new_tab)

                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("appearance.set", {"appearance": app, "backup": backup, "dryRun": dry_run}, warnings)

        raise BootlyError("Missing appearance subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- META ----------------
    if domain == "meta":
        if action == "get":
            doc = load_document(data_path)
            return ("meta.get", {"meta": doc["meta"]}, warnings)

        if action == "set":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                meta = doc["meta"]
                if args.title is not None:
                    meta["title"] = args.title.strip()
                if args.brand is not None:
                    meta["brand"] = args.brand.strip()
                if args.subtitle is not None:
                    meta["subtitle"] = args.subtitle.strip()
                if args.description is not None:
                    meta["description"] = args.description.strip()
                if args.footer is not None:
                    meta["footer"] = args.footer.strip()
                if args.clear_favicon:
                    meta["favicon"] = None
                elif args.favicon is not None:
                    meta["favicon"] = args.favicon.strip() or None

                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("meta.set", {"meta": meta, "backup": backup, "dryRun": dry_run}, warnings)

        raise BootlyError("Missing meta subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- SEARCH ----------------
    if domain == "search":
        if action == "list":
            doc = load_document(data_path)
            return ("search.list", doc["search"], warnings)

        if action == "add":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                eid = args.id.strip()
                if any(e["id"] == eid for e in doc["search"]["engines"]):
                    raise BootlyError(f"Search engine '{eid}' already exists.", code="CONFLICT", exit_code=EXIT_CONFLICT)
                eng: Dict[str, Any] = {
                    "id": eid,
                    "title": args.title.strip(),
                    "urlTemplate": args.url_template.strip(),
                }
                if args.shortcut is not None:
                    eng["shortcut"] = args.shortcut.strip()
                if args.icon is not None:
                    eng["icon"] = parse_icon_spec(
                        args.icon_type,
                        args.icon,
                        None,
                        None,
                        uploads_dir,
                        args.title,
                        dry_run=dry_run,
                    )
                doc["search"]["engines"].append(eng)
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("search.add", {"engine": eng, "backup": backup, "dryRun": dry_run}, warnings)

        if action == "update":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                eng = next((e for e in doc["search"]["engines"] if e["id"] == args.id), None)
                if eng is None:
                    raise BootlyError(f"Search engine not found: '{args.id}'", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)
                if args.title is not None:
                    eng["title"] = args.title.strip()
                if args.url_template is not None:
                    eng["urlTemplate"] = args.url_template.strip()
                if args.shortcut is not None:
                    eng["shortcut"] = args.shortcut.strip()
                if args.icon is not None or args.icon_type is not None:
                    eng["icon"] = parse_icon_spec(
                        args.icon_type,
                        args.icon if args.icon is not None else eng.get("icon", {}).get("value"),
                        None,
                        None,
                        uploads_dir,
                        eng["title"],
                        dry_run=dry_run,
                    )
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("search.update", {"engine": eng, "backup": backup, "dryRun": dry_run}, warnings)

        if action == "rm":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                engines = doc["search"]["engines"]
                target = next((e for e in engines if e["id"] == args.id), None)
                if target is None:
                    raise BootlyError(f"Search engine not found: '{args.id}'", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)
                if len(engines) <= 1:
                    raise BootlyError("Cannot remove the last remaining search engine.", code="CONFLICT", exit_code=EXIT_CONFLICT)
                if doc["search"]["defaultEngineId"] == args.id:
                    if not args.new_default:
                        raise BootlyError(
                            f"Cannot remove default search engine '{args.id}' without --new-default <id>.",
                            code="CONFLICT",
                            exit_code=EXIT_CONFLICT,
                        )
                    if not any(e["id"] == args.new_default and e["id"] != args.id for e in engines):
                        raise BootlyError(
                            f"Replacement default engine not found: '{args.new_default}'",
                            code="NOT_FOUND",
                            exit_code=EXIT_NOT_FOUND,
                        )
                    doc["search"]["defaultEngineId"] = args.new_default
                doc["search"]["engines"] = [e for e in engines if e["id"] != args.id]
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("search.rm", {"removed": target, "defaultEngineId": doc["search"]["defaultEngineId"], "backup": backup, "dryRun": dry_run}, warnings)

        if action == "default":
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                if not any(e["id"] == args.id for e in doc["search"]["engines"]):
                    raise BootlyError(f"Search engine not found: '{args.id}'", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)
                doc["search"]["defaultEngineId"] = args.id
                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                return ("search.default", {"defaultEngineId": args.id, "backup": backup, "dryRun": dry_run}, warnings)

        raise BootlyError("Missing search subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- ICON ----------------
    if domain == "icon":
        if action == "spec":
            return ("icon.spec", build_lumen_icon_spec(), warnings)

        if action == "validate":
            svg_text, src_label = read_svg_input(args.path, None)
            res = validate_lumen_svg(svg_text, strict=bool(args.strict))
            if not res["valid"]:
                raise BootlyError(
                    f"SVG validation failed for '{src_label}' ({len(res['errors'])} error(s)).",
                    code="SVG_VALIDATION_ERROR",
                    exit_code=EXIT_VALIDATION,
                    details=res["errors"],
                )
            return ("icon.validate", {"path": src_label, **res}, list(res["warnings"]))

        if action == "fetch":
            target = args.target
            apply_site_id = args.site_id
            url_to_fetch = target
            if ":" not in target:
                # Resolve as existing site ID when target has no URL scheme
                doc = load_document(data_path)
                site = find_site(doc, target)
                url_to_fetch = site["url"]
                if not apply_site_id:
                    apply_site_id = site["id"]

            fetched = fetch_icon_to_uploads(
                url_to_fetch,
                uploads_dir,
                allow_private=bool(args.allow_private),
                dry_run=dry_run,
            )
            backup = None
            if apply_site_id:
                with file_lock(data_path.parent / ".bootly.lock"):
                    doc = load_document(data_path)
                    site = find_site(doc, apply_site_id)
                    site["icon"] = {
                        "type": "image",
                        "value": fetched["uploadPath"],
                        "bg": None,
                        "plate": "pearl",
                    }
                    backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
            return ("icon.fetch", {**fetched, "appliedSiteId": apply_site_id, "backup": backup, "dryRun": dry_run}, warnings)

        if action == "set":
            source_count = sum(
                1 for x in (args.source, args.svg_file, args.svg_inline) if x is not None
            )
            if source_count != 1:
                raise BootlyError(
                    "Provide exactly one of <source>, --svg-file <path>, or --svg-inline <svg>.",
                    code="USAGE_ERROR",
                    exit_code=EXIT_USAGE,
                )
            with file_lock(data_path.parent / ".bootly.lock"):
                doc = load_document(data_path)
                site = find_site(doc, args.site_id)
                svg_val_res: Optional[Dict[str, Any]] = None
                pending_svg_set: Optional[str] = None
                explicit_brand_set = _validate_brand_color_arg(args.brand_color)

                if args.svg_file is not None or args.svg_inline is not None:
                    svg_text, _ = read_svg_input(args.svg_file, args.svg_inline)
                    icon_obj, svg_val_res, pending_svg_set = prepare_lumen_svg_glyph(
                        site["id"],
                        svg_text,
                        strict=bool(args.strict),
                        brand_color=explicit_brand_set,
                    )
                    site["icon"] = icon_obj
                    warnings.extend(svg_val_res["warnings"])
                elif args.icon_type == "svg":
                    assert args.source is not None
                    if args.source.startswith("/uploads/glyphs/"):
                        if not SVG_GLYPH_PATH_RE.match(args.source):
                            raise BootlyError(
                                f"Invalid SVG glyph path '{args.source}'. Expected /uploads/glyphs/<slug>.svg.",
                                code="VALIDATION_ERROR",
                                exit_code=EXIT_VALIDATION,
                            )
                        disk_svg = uploads_dir / args.source[len("/uploads/") :]
                        detected_color: Optional[str] = None
                        if disk_svg.is_file():
                            svg_text = disk_svg.read_text(encoding="utf-8")
                            svg_val_res = validate_lumen_svg(svg_text, strict=bool(args.strict))
                            if not svg_val_res["valid"]:
                                raise BootlyError(
                                    f"SVG validation failed for '{args.source}' ({len(svg_val_res['errors'])} error(s)).",
                                    code="SVG_VALIDATION_ERROR",
                                    exit_code=EXIT_VALIDATION,
                                    details=svg_val_res["errors"],
                                )
                            warnings.extend(svg_val_res["warnings"])
                            detected_color = svg_val_res.get("primaryBrandColor")
                        new_ic: Dict[str, Any] = {"type": "svg", "value": args.source, "bg": None}
                        final_color = explicit_brand_set or detected_color
                        if final_color is not None:
                            new_ic["color"] = final_color
                        site["icon"] = new_ic
                    else:
                        svg_text, _ = read_svg_input(args.source, None)
                        icon_obj, svg_val_res, pending_svg_set = prepare_lumen_svg_glyph(
                            site["id"],
                            svg_text,
                            strict=bool(args.strict),
                            brand_color=explicit_brand_set,
                        )
                        site["icon"] = icon_obj
                        warnings.extend(svg_val_res["warnings"])
                else:
                    new_ic = parse_icon_spec(
                        args.icon_type,
                        args.source,
                        args.icon_bg,
                        args.plate,
                        uploads_dir,
                        site["title"],
                        dry_run=dry_run,
                    )
                    if explicit_brand_set is not None:
                        new_ic["color"] = explicit_brand_set
                    site["icon"] = new_ic

                if pending_svg_set is not None:
                    doc["updatedAt"] = utc_now_iso()
                    pre_errors, _ = validate_document(doc, uploads_dir=uploads_dir, check_files=False)
                    if pre_errors:
                        raise BootlyError(
                            f"Validation failed ({len(pre_errors)} error(s)); no changes written.",
                            code="VALIDATION_ERROR",
                            exit_code=EXIT_VALIDATION,
                            details=pre_errors,
                        )
                    write_lumen_svg_glyph(site["id"], pending_svg_set, uploads_dir, dry_run=dry_run)

                backup = save_mutated_document(data_path, uploads_dir, doc, dry_run=dry_run, no_backup=no_backup)
                out_payload: Dict[str, Any] = {
                    "siteId": site["id"],
                    "icon": site["icon"],
                    "backup": backup,
                    "dryRun": dry_run,
                }
                if svg_val_res is not None:
                    out_payload["svgValidation"] = svg_val_res
                return ("icon.set", out_payload, warnings)

        if action == "audit":
            doc = load_document(data_path)
            strict_svg = bool(getattr(args, "strict", False))
            counts = {"total": len(doc["items"]), "svg": 0, "imageLocal": 0, "imageRemote": 0, "iconify": 0, "text": 0}
            missing: List[Dict[str, str]] = []
            remote: List[Dict[str, str]] = []
            svg_invalid: List[Dict[str, Any]] = []
            svg_warnings_list: List[Dict[str, Any]] = []
            local_ok = 0
            svg_valid_count = 0

            for item in doc["items"]:
                ic = item["icon"]
                itype = ic["type"]
                val = ic["value"]
                if itype == "svg":
                    counts["svg"] += 1
                    if not SVG_GLYPH_PATH_RE.match(val):
                        svg_invalid.append(
                            {
                                "id": item["id"],
                                "title": item["title"],
                                "path": val,
                                "errors": [f"Invalid SVG glyph path '{val}'"],
                                "warnings": [],
                            }
                        )
                        continue
                    rel = val[len("/uploads/") :]
                    svg_disk = uploads_dir / rel
                    if not svg_disk.is_file():
                        missing.append({"id": item["id"], "title": item["title"], "path": val})
                        svg_invalid.append(
                            {
                                "id": item["id"],
                                "title": item["title"],
                                "path": val,
                                "errors": [f"Missing SVG glyph file '{svg_disk}'"],
                                "warnings": [],
                            }
                        )
                        continue
                    try:
                        svg_text = svg_disk.read_text(encoding="utf-8")
                    except (OSError, UnicodeDecodeError) as exc:
                        svg_invalid.append(
                            {
                                "id": item["id"],
                                "title": item["title"],
                                "path": val,
                                "errors": [f"Failed to read UTF-8 SVG: {exc}"],
                                "warnings": [],
                            }
                        )
                        continue
                    res = validate_lumen_svg(svg_text, strict=strict_svg)
                    if res["valid"]:
                        svg_valid_count += 1
                        if res["warnings"]:
                            svg_warnings_list.append(
                                {
                                    "id": item["id"],
                                    "title": item["title"],
                                    "path": val,
                                    "warnings": res["warnings"],
                                }
                            )
                    else:
                        svg_invalid.append(
                            {
                                "id": item["id"],
                                "title": item["title"],
                                "path": val,
                                "errors": res["errors"],
                                "warnings": res["warnings"],
                            }
                        )
                elif itype == "image":
                    if val.startswith("/uploads/"):
                        counts["imageLocal"] += 1
                        rel = val[len("/uploads/") :]
                        if (uploads_dir / rel).is_file():
                            local_ok += 1
                        else:
                            missing.append({"id": item["id"], "title": item["title"], "path": val})
                    else:
                        counts["imageRemote"] += 1
                        remote.append({"id": item["id"], "title": item["title"], "url": val})
                elif itype == "iconify":
                    counts["iconify"] += 1
                elif itype == "text":
                    counts["text"] += 1

            passed = len(missing) == 0 and len(svg_invalid) == 0
            if svg_invalid:
                warnings.append(f"{len(svg_invalid)} SVG glyph(s) failed Lumen Matrix validation.")
            if missing:
                warnings.append(f"{len(missing)} referenced local icon file(s) missing on disk.")
            if svg_warnings_list:
                warnings.append(f"{len(svg_warnings_list)} SVG glyph(s) have quality advisories.")

            return (
                "icon.audit",
                {
                    "passed": passed,
                    "strict": strict_svg,
                    "counts": counts,
                    "svgValidCount": svg_valid_count,
                    "svgInvalidCount": len(svg_invalid),
                    "svgInvalid": svg_invalid,
                    "svgWarningCount": len(svg_warnings_list),
                    "svgWarnings": svg_warnings_list,
                    "localOk": local_ok,
                    "missingLocalCount": len(missing),
                    "missingLocal": missing,
                    "remoteCount": len(remote),
                    "remote": remote,
                },
                warnings,
            )

        raise BootlyError("Missing icon subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    # ---------------- BACKUP ----------------
    if domain == "backup":
        backups_dir = data_path.parent / "backups"
        if action == "list":
            items_out = []
            if backups_dir.is_dir():
                files = sorted(
                    [p for p in backups_dir.iterdir() if p.is_file() and p.suffix == ".json"],
                    key=lambda p: (p.stat().st_mtime, p.name),
                    reverse=True,
                )
                for p in files:
                    st = p.stat()
                    items_out.append(
                        {
                            "filename": p.name,
                            "path": str(p),
                            "bytes": st.st_size,
                            "modifiedAt": datetime.datetime.fromtimestamp(st.st_mtime, datetime.timezone.utc).strftime(
                                "%Y-%m-%dT%H:%M:%SZ"
                            ),
                        }
                    )
            return ("backup.list", {"backupsDir": str(backups_dir), "count": len(items_out), "backups": items_out}, warnings)

        if action == "create":
            if not data_path.is_file():
                raise BootlyError(f"Data file not found: {data_path}", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)
            if dry_run:
                return ("backup.create", {"backup": None, "dryRun": True}, warnings)
            with file_lock(data_path.parent / ".bootly.lock"):
                bp = create_backup(data_path, label=args.label)
            return ("backup.create", {"backup": str(bp), "filename": bp.name if bp else None}, warnings)

        if action == "restore":
            fname = pathlib.Path(args.filename).name
            if fname != args.filename or ".." in fname:
                raise BootlyError(f"Invalid backup filename: '{args.filename}'", code="USAGE_ERROR", exit_code=EXIT_USAGE)
            src = backups_dir / fname
            if not src.is_file():
                raise BootlyError(f"Backup not found: '{fname}'", code="NOT_FOUND", exit_code=EXIT_NOT_FOUND)
            restored_doc = load_document(src)
            errors, warns = validate_document(restored_doc, uploads_dir=uploads_dir, check_files=False)
            if errors:
                raise BootlyError(
                    f"Backup '{fname}' is invalid ({len(errors)} error(s)); restore aborted.",
                    code="VALIDATION_ERROR",
                    exit_code=EXIT_VALIDATION,
                    details=errors,
                )
            pre_backup = None
            if not dry_run:
                with file_lock(data_path.parent / ".bootly.lock"):
                    if not no_backup:
                        pb = create_backup(data_path, label="pre-restore")
                        pre_backup = str(pb) if pb else None
                    atomic_write_json(data_path, restored_doc)
            return (
                "backup.restore",
                {
                    "restoredFrom": str(src),
                    "preRestoreBackup": pre_backup,
                    "groups": len(restored_doc["groups"]),
                    "items": len(restored_doc["items"]),
                    "dryRun": dry_run,
                },
                warns,
            )

        raise BootlyError("Missing backup subcommand.", code="USAGE_ERROR", exit_code=EXIT_USAGE)

    raise BootlyError("No command specified. Run `bootly --help` for usage.", code="USAGE_ERROR", exit_code=EXIT_USAGE)


# ---------------------------------------------------------------------------
# Entrypoint
# ---------------------------------------------------------------------------


def _configure_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        reconf = getattr(stream, "reconfigure", None)
        if callable(reconf):
            try:
                reconf(encoding="utf-8", errors="replace")
            except Exception:
                pass


def main(argv: Optional[Sequence[str]] = None) -> int:
    _configure_stdio()
    raw_argv = list(sys.argv[1:] if argv is None else argv)

    json_output = False
    quiet = False
    command_label = "bootly"

    try:
        gopts, rest = extract_global_flags(raw_argv)
        json_output = bool(gopts["json_output"])
        quiet = bool(gopts["quiet"])

        if gopts["show_version"]:
            payload = {"version": __version__, "python": sys.version.split()[0]}
            if json_output:
                print(json.dumps({"ok": True, "command": "version", "data": payload, "warnings": []}, ensure_ascii=False))
            elif not quiet:
                print(f"bootly {__version__} (Python {payload['python']})")
            return EXIT_OK

        parser = build_parser()
        if not rest:
            parser.print_help(sys.stdout if not json_output else sys.stderr)
            return EXIT_USAGE

        args = parser.parse_args(rest)
        if not args.domain:
            parser.print_help(sys.stdout if not json_output else sys.stderr)
            return EXIT_USAGE

        command_label = f"{args.domain}.{args.action}" if getattr(args, "action", None) else args.domain
        data_path, uploads_dir = resolve_paths(gopts["data"], gopts["uploads"])

        cmd_name, data, warnings = dispatch(
            args=args,
            data_path=data_path,
            uploads_dir=uploads_dir,
            dry_run=bool(gopts["dry_run"]),
            no_backup=bool(gopts["no_backup"]),
        )

        if json_output:
            envelope = {
                "ok": True,
                "command": cmd_name,
                "data": data,
                "warnings": warnings,
            }
            print(json.dumps(envelope, indent=2, ensure_ascii=False))
        elif not quiet:
            if cmd_name == "export" and not getattr(args, "out", None):
                print(json.dumps(data, indent=2, ensure_ascii=False))
            else:
                print(format_human(cmd_name, data))
        return EXIT_OK

    except BootlyError as exc:
        if json_output:
            err_env = {
                "ok": False,
                "command": command_label,
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                },
            }
            print(json.dumps(err_env, indent=2, ensure_ascii=False))
        else:
            sys.stderr.write(f"error [{exc.code}]: {exc.message}\n")
            for detail in exc.details:
                sys.stderr.write(f"  - {detail}\n")
        return exc.exit_code
    except SystemExit as exc:
        code = exc.code if isinstance(exc.code, int) else EXIT_OK
        return code
    except KeyboardInterrupt:
        return EXIT_RUNTIME
    except Exception as exc:
        if json_output:
            err_env = {
                "ok": False,
                "command": command_label,
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": str(exc),
                    "details": [],
                },
            }
            print(json.dumps(err_env, indent=2, ensure_ascii=False))
        else:
            sys.stderr.write(f"error [INTERNAL_ERROR]: {exc}\n")
        return EXIT_RUNTIME


if __name__ == "__main__":
    sys.exit(main())
