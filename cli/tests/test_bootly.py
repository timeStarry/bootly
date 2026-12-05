"""Comprehensive unittest suite for the zero-dependency Bootly CLI.

Compatible with Python 3.9+ standard library (zero pip dependencies).
"""

from __future__ import annotations

import ast
import base64
import http.server
import io
import json
import os
import pathlib
import shutil
import sqlite3
import subprocess
import sys
import tarfile
import tempfile
import threading
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest import mock
from typing import Any, Dict, List, Optional, Tuple

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
CLI_DIR = REPO_ROOT / "cli"
sys.path.insert(0, str(CLI_DIR))

import bootly  # noqa: E402

# Minimal valid 1x1 transparent PNG
PNG_1X1_BYTES = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
)

REAL_SNAPSHOT_DIR = (
    pathlib.Path(os.environ["BOOTLY_TEST_SUNPANEL_SNAPSHOT"])
    if os.environ.get("BOOTLY_TEST_SUNPANEL_SNAPSHOT")
    else None
)


def make_seed_doc() -> Dict[str, Any]:
    return {
        "$schema": "./bootly.schema.json",
        "version": 1,
        "updatedAt": "2026-12-05T00:00:00Z",
        "meta": {
            "title": "Bootly Test",
            "brand": "光溯星河 · Bootly",
            "subtitle": "个人空间导航站",
            "description": "Test station",
            "footer": "© 2026 Bootly",
            "favicon": None,
        },
        "appearance": {
            "defaultViewMode": "grid",
            "defaultDensity": "comfortable",
            "themeTone": "auto",
            "clock": {"show": True, "showSeconds": True, "format24h": True},
            "wallpaper": {
                "type": "preset",
                "value": "observatory-slate",
                "blur": 0,
                "scrim": 0,
            },
            "showDock": True,
            "showNetworkToggle": True,
            "openInNewTab": True,
        },
        "search": {
            "show": True,
            "defaultEngineId": "bing",
            "openInNewTab": True,
            "engines": [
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
            ],
        },
        "dock": ["blog"],
        "groups": [
            {"id": "quick-links", "title": "快速链接", "icon": "zap", "description": "", "order": 0},
            {"id": "tools", "title": "在线工具", "icon": "wrench", "description": "Dev tools", "order": 1},
        ],
        "items": [
            {
                "id": "blog",
                "groupId": "quick-links",
                "title": "博客",
                "url": "https://blog.tsio.top",
                "lanUrl": None,
                "lanOnly": False,
                "description": "个人博客",
                "icon": {"type": "image", "value": "/uploads/icons/blog.png", "bg": None, "plate": "pearl"},
                "openInNewTab": True,
                "tags": ["personal"],
                "order": 0,
            },
            {
                "id": "siyuan",
                "groupId": "quick-links",
                "title": "思源笔记",
                "url": "https://siyuan.tsio.top",
                "lanUrl": "http://192.168.1.100:6806",
                "lanOnly": False,
                "description": "自部署思源笔记",
                "icon": {"type": "iconify", "value": "mdi:notebook", "bg": None, "plate": "tinted"},
                "openInNewTab": True,
                "tags": ["notes"],
                "order": 1,
            },
            {
                "id": "esphome",
                "groupId": "tools",
                "title": "ESPHome(内网)",
                "url": "http://server:6052",
                "lanUrl": "http://server:6052",
                "lanOnly": True,
                "description": "ESPHome控制面板",
                "icon": {"type": "text", "value": "ESP", "bg": None, "plate": "tinted"},
                "openInNewTab": True,
                "tags": ["iot"],
                "order": 0,
            },
        ],
    }


class BaseCLITest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory(prefix="bootly-test-")
        self.root = pathlib.Path(self.tmpdir.name)
        self.data_path = self.root / "data" / "bootly.json"
        self.uploads_dir = self.root / "uploads"
        self.data_path.parent.mkdir(parents=True, exist_ok=True)
        (self.uploads_dir / "icons").mkdir(parents=True, exist_ok=True)
        (self.uploads_dir / "icons" / "blog.png").write_bytes(PNG_1X1_BYTES)
        self.data_path.write_text(json.dumps(make_seed_doc(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    def tearDown(self) -> None:
        self.tmpdir.cleanup()

    def run_cli(
        self,
        args: List[str],
        use_temp_paths: bool = True,
        json_flag: bool = True,
    ) -> Tuple[int, str, str, Optional[Dict[str, Any]]]:
        argv: List[str] = []
        if use_temp_paths:
            argv.extend(["--data", str(self.data_path), "--uploads", str(self.uploads_dir)])
        argv.extend(args)
        if json_flag and "--json" not in argv:
            argv.append("--json")
        out_buf = io.StringIO()
        err_buf = io.StringIO()
        with redirect_stdout(out_buf), redirect_stderr(err_buf):
            code = bootly.main(argv)
        out = out_buf.getvalue()
        err = err_buf.getvalue()
        parsed = None
        if json_flag and out.strip():
            parsed = json.loads(out)
        return code, out, err, parsed


class TestCompatibilityAndSchema(BaseCLITest):
    def test_python39_syntax_compatibility(self) -> None:
        src = (CLI_DIR / "bootly.py").read_text(encoding="utf-8")
        tree = ast.parse(src)
        self.assertIn("from __future__ import annotations", src)
        self.assertNotIn("datetime.UTC", src)
        # Ensure no Python 3.10+ match statements
        for node in ast.walk(tree):
            self.assertNotEqual(type(node).__name__, "Match")

    def test_schema_file_valid_json(self) -> None:
        schema_path = REPO_ROOT / "data" / "bootly.schema.json"
        self.assertTrue(schema_path.is_file())
        schema = json.loads(schema_path.read_text(encoding="utf-8"))
        self.assertEqual(schema["$schema"], "https://json-schema.org/draft/2020-12/schema")
        presets = schema["$defs"]["WallpaperConfig"]["allOf"][0]["then"]["properties"]["value"]["enum"]
        self.assertEqual(tuple(presets), bootly.VALID_WALLPAPER_PRESET_IDS)

    def test_repo_migrated_data_is_valid(self) -> None:
        repo_data = REPO_ROOT / "data" / "bootly.json"
        repo_uploads = REPO_ROOT / "uploads"
        if not repo_data.is_file():
            self.skipTest("Repo data/bootly.json not present")
        code, _, _, payload = self.run_cli(
            ["--data", str(repo_data), "--uploads", str(repo_uploads), "validate", "--check-files", "--strict"],
            use_temp_paths=False,
        )
        self.assertEqual(code, bootly.EXIT_OK, payload)
        assert payload is not None
        self.assertTrue(payload["ok"])
        self.assertGreaterEqual(payload["data"]["groups"], 4)
        self.assertGreaterEqual(payload["data"]["items"], 20)


class TestGlobalFlagsAndValidation(BaseCLITest):
    def test_version_and_flag_ordering(self) -> None:
        code, _, _, payload = self.run_cli(["--version"], use_temp_paths=False)
        self.assertEqual(code, bootly.EXIT_OK)
        assert payload is not None
        self.assertEqual(payload["data"]["version"], bootly.__version__)

        # Global --json BEFORE subcommand
        code2, _, _, p2 = self.run_cli(["--json", "stats"])
        self.assertEqual(code2, bootly.EXIT_OK)
        assert p2 is not None
        self.assertEqual(p2["data"]["counts"]["items"], 3)

    def test_exit_codes(self) -> None:
        # Usage error -> 2
        code, _, _, p = self.run_cli(["site", "add"])
        self.assertEqual(code, bootly.EXIT_USAGE)
        assert p is not None and not p["ok"]

        # Not found -> 4
        code, _, _, p = self.run_cli(["site", "get", "nonexistent-id"])
        self.assertEqual(code, bootly.EXIT_NOT_FOUND)
        assert p is not None and p["error"]["code"] == "NOT_FOUND"

    def test_validation_rejects_xss_traversal_and_invariants(self) -> None:
        doc = make_seed_doc()
        doc["items"][0]["url"] = "javascript:alert(1)"
        doc["items"][0]["icon"]["value"] = "/uploads/../etc/passwd"
        doc["groups"].append({"id": "all", "title": "All", "icon": "grid", "description": "", "order": 2})
        doc["dock"].append("ghost-site")
        doc["appearance"]["wallpaper"]["value"] = "nonexistent-preset"
        doc["search"]["engines"][0]["urlTemplate"] = "https://example.com/no-placeholder"
        self.data_path.write_text(json.dumps(doc), encoding="utf-8")

        code, _, _, p = self.run_cli(["validate", "--check-files"])
        self.assertEqual(code, bootly.EXIT_VALIDATION)
        assert p is not None and not p["ok"]
        details = "\n".join(p["error"]["details"])
        self.assertIn("unsafe URL", details)
        self.assertIn("unsafe local upload path", details)
        self.assertIn("reserved group id 'all'", details)
        self.assertIn("unknown site id 'ghost-site'", details)
        self.assertIn("unknown preset", details)
        self.assertIn("%s", details)

    def test_export_stdout_and_file(self) -> None:
        code, out, _, _ = self.run_cli(["export"], json_flag=False)
        self.assertEqual(code, bootly.EXIT_OK)
        exported = json.loads(out)
        self.assertEqual(len(exported["items"]), 3)

        out_file = self.root / "exported.json"
        code2, _, _, p2 = self.run_cli(["export", "--out", str(out_file)])
        self.assertEqual(code2, bootly.EXIT_OK)
        self.assertTrue(out_file.is_file())
        assert p2 is not None and p2["data"]["items"] == 3


class TestSiteGroupDockCommands(BaseCLITest):
    def test_site_crud_move_reorder_dry_run(self) -> None:
        # Dry run add does not write
        before_text = self.data_path.read_text(encoding="utf-8")
        code, _, _, p = self.run_cli(
            [
                "--dry-run",
                "site",
                "add",
                "--group",
                "tools",
                "--id",
                "cyberchef",
                "--title",
                "CyberChef",
                "--url",
                "https://gchq.github.io/CyberChef/",
                "--desc",
                "Swiss army knife",
                "--plate",
                "full",
                "--tags",
                "crypto,utils",
                "--open-in-new-tab",
                "false",
                "--pin",
            ]
        )
        self.assertEqual(code, bootly.EXIT_OK)
        assert p is not None and p["data"]["dryRun"] is True
        self.assertEqual(self.data_path.read_text(encoding="utf-8"), before_text)

        # Real add
        code, _, _, p = self.run_cli(
            [
                "site",
                "add",
                "--group",
                "tools",
                "--id",
                "cyberchef",
                "--title",
                "CyberChef",
                "--url",
                "https://gchq.github.io/CyberChef/",
                "--lan-url",
                "http://10.0.0.5:8000",
                "--desc",
                "Swiss army knife",
                "--icon",
                "iconify:mdi:chef-hat",
                "--plate",
                "dark-glass",
                "--tags",
                "crypto,utils",
                "--open-in-new-tab",
                "false",
                "--pin",
            ]
        )
        self.assertEqual(code, bootly.EXIT_OK)
        assert p is not None
        self.assertTrue(p["data"]["pinned"])
        self.assertEqual(p["data"]["site"]["openInNewTab"], False)
        self.assertEqual(p["data"]["site"]["icon"]["plate"], "dark-glass")

        # Duplicate add without --force -> conflict (5)
        code_dup, _, _, _ = self.run_cli(
            ["site", "add", "--group", "tools", "--id", "cyberchef", "--title", "Dup", "--url", "https://example.com"]
        )
        self.assertEqual(code_dup, bootly.EXIT_CONFLICT)

        # Duplicate add with --force succeeds
        code_force, _, _, _ = self.run_cli(
            [
                "site",
                "add",
                "--group",
                "tools",
                "--id",
                "cyberchef",
                "--title",
                "CyberChef v2",
                "--url",
                "https://gchq.github.io/CyberChef/",
                "--force",
            ]
        )
        self.assertEqual(code_force, bootly.EXIT_OK)

        # List filters
        code_l, _, _, pl = self.run_cli(["site", "list", "--lan-only"])
        self.assertEqual(code_l, bootly.EXIT_OK)
        assert pl is not None and pl["data"]["count"] == 1
        self.assertEqual(pl["data"]["items"][0]["id"], "esphome")

        # Update
        code_u, _, _, pu = self.run_cli(
            [
                "site",
                "update",
                "cyberchef",
                "--title",
                "CyberChef Updated",
                "--clear-lan-url",
                "--tags",
                "sec,encode",
                "--plate",
                "tinted",
            ]
        )
        self.assertEqual(code_u, bootly.EXIT_OK)
        assert pu is not None
        self.assertIsNone(pu["data"]["site"]["lanUrl"])
        self.assertEqual(pu["data"]["site"]["tags"], ["sec", "encode"])

        # Move to quick-links index 0
        code_m, _, _, pm = self.run_cli(["site", "move", "cyberchef", "--group", "quick-links", "--index", "0"])
        self.assertEqual(code_m, bootly.EXIT_OK)
        assert pm is not None and pm["data"]["site"]["groupId"] == "quick-links"
        self.assertEqual(pm["data"]["site"]["order"], 0)

        # Reorder quick-links
        code_r, _, _, pr = self.run_cli(["site", "reorder", "--group", "quick-links", "siyuan", "blog", "cyberchef"])
        self.assertEqual(code_r, bootly.EXIT_OK)
        assert pr is not None and pr["data"]["order"] == ["siyuan", "blog", "cyberchef"]

        # Remove unpins from dock
        code_rm, _, _, prm = self.run_cli(["site", "rm", "cyberchef"])
        self.assertEqual(code_rm, bootly.EXIT_OK)
        assert prm is not None and prm["data"]["unpinnedFromDock"] is True

        # Remove nonexistent with --force succeeds cleanly
        code_rmf, _, _, _ = self.run_cli(["site", "rm", "cyberchef", "--force"])
        self.assertEqual(code_rmf, bootly.EXIT_OK)

    def test_group_commands_and_safe_delete(self) -> None:
        code, _, _, p = self.run_cli(["group", "add", "--id", "ai", "--title", "AI 工具", "--icon", "sparkles"])
        self.assertEqual(code, bootly.EXIT_OK)
        assert p is not None and p["data"]["group"]["order"] == 2

        code_u, _, _, pu = self.run_cli(["group", "update", "ai", "--title", "AI & LLM", "--desc", "Models"])
        self.assertEqual(code_u, bootly.EXIT_OK)
        assert pu is not None and pu["data"]["group"]["title"] == "AI & LLM"

        code_ro, _, _, pro = self.run_cli(["group", "reorder", "ai", "tools", "quick-links"])
        self.assertEqual(code_ro, bootly.EXIT_OK)
        assert pro is not None and pro["data"]["order"] == ["ai", "tools", "quick-links"]

        # Non-empty group delete refused
        code_ref, _, _, _ = self.run_cli(["group", "rm", "tools"])
        self.assertEqual(code_ref, bootly.EXIT_CONFLICT)

        # Move-to succeeds
        code_mv, _, _, pmv = self.run_cli(["group", "rm", "tools", "--move-to", "ai"])
        self.assertEqual(code_mv, bootly.EXIT_OK)
        assert pmv is not None and pmv["data"]["movedItems"] == 1

        # Cascade delete removes contained sites
        code_cas, _, _, pcas = self.run_cli(["group", "rm", "ai", "--cascade"])
        self.assertEqual(code_cas, bootly.EXIT_OK)
        assert pcas is not None and pcas["data"]["deletedItems"] == ["esphome"]

    def test_dock_commands(self) -> None:
        code, _, _, p = self.run_cli(["dock", "pin", "siyuan", "--index", "0"])
        self.assertEqual(code, bootly.EXIT_OK)
        assert p is not None and p["data"]["dock"] == ["siyuan", "blog"]

        code_r, _, _, pr = self.run_cli(["dock", "reorder", "blog", "siyuan"])
        self.assertEqual(code_r, bootly.EXIT_OK)
        assert pr is not None and pr["data"]["dock"] == ["blog", "siyuan"]

        code_u, _, _, pu = self.run_cli(["dock", "unpin", "blog"])
        self.assertEqual(code_u, bootly.EXIT_OK)
        assert pu is not None and pu["data"]["dock"] == ["siyuan"]

        code_l, _, _, pl = self.run_cli(["dock", "list"])
        self.assertEqual(code_l, bootly.EXIT_OK)
        assert pl is not None and pl["data"]["ids"] == ["siyuan"]


class TestAppearanceMetaWallpaperSearchBackup(BaseCLITest):
    def test_wallpaper_appearance_meta_search(self) -> None:
        code, _, _, pl = self.run_cli(["wallpaper", "list"])
        self.assertEqual(code, bootly.EXIT_OK)
        assert pl is not None and len(pl["data"]["presets"]) == 4
        preset_ids = [p["id"] for p in pl["data"]["presets"]]
        self.assertEqual(
            preset_ids,
            ["observatory-slate", "braun-ceramic", "blueprint-cobalt", "phosphor-obsidian"],
        )

        # Set canonical Lumen Matrix preset via --preset flag
        code_p, _, _, pp = self.run_cli(["wallpaper", "set", "--preset", "braun-ceramic", "--blur", "0", "--scrim", "0"])
        self.assertEqual(code_p, bootly.EXIT_OK, pp)
        assert pp is not None and pp["data"]["wallpaper"]["value"] == "braun-ceramic"
        self.assertEqual(pp["warnings"], [])

        # Legacy preset alias resolves cleanly to canonical Lumen Matrix preset with warning
        code_w, _, _, pw = self.run_cli(["wallpaper", "set", "--type", "preset", "--value", "fjord-mist", "--blur", "8", "--scrim", "0.3"])
        self.assertEqual(code_w, bootly.EXIT_OK, pw)
        assert pw is not None and pw["data"]["wallpaper"]["value"] == "blueprint-cobalt"
        self.assertTrue(any("fjord-mist" in w and "blueprint-cobalt" in w for w in pw["warnings"]))

        # Legacy preset via --preset flag also resolves gracefully
        code_leg, _, _, pleg = self.run_cli(["wallpaper", "set", "--preset", "alpine-dusk"])
        self.assertEqual(code_leg, bootly.EXIT_OK, pleg)
        assert pleg is not None and pleg["data"]["wallpaper"]["value"] == "phosphor-obsidian"

        # Unknown preset rejected
        code_badp, _, _, _ = self.run_cli(["wallpaper", "set", "--preset", "unknown-theme"])
        self.assertEqual(code_badp, bootly.EXIT_VALIDATION)

        # Upload local wallpaper file
        local_wp = self.root / "custom.png"
        local_wp.write_bytes(PNG_1X1_BYTES)
        code_wu, _, _, pwu = self.run_cli(["wallpaper", "set", "--type", "upload", "--value", str(local_wp)])
        self.assertEqual(code_wu, bootly.EXIT_OK)
        assert pwu is not None
        wp_val = pwu["data"]["wallpaper"]["value"]
        self.assertTrue(wp_val.startswith("/uploads/wallpapers/"))
        self.assertTrue((self.uploads_dir / wp_val[len("/uploads/") :]).is_file())

        # Appearance
        code_a, _, _, pa = self.run_cli(
            ["appearance", "set", "--view-mode", "card", "--density", "compact", "--theme", "light", "--clock-seconds", "false", "--dock-show", "false"]
        )
        self.assertEqual(code_a, bootly.EXIT_OK)
        assert pa is not None
        self.assertEqual(pa["data"]["appearance"]["defaultViewMode"], "card")
        self.assertEqual(pa["data"]["appearance"]["clock"]["showSeconds"], False)

        # Meta
        code_m, _, _, pm = self.run_cli(["meta", "set", "--brand", "New Brand", "--footer", "© 2026"])
        self.assertEqual(code_m, bootly.EXIT_OK)
        assert pm is not None and pm["data"]["meta"]["brand"] == "New Brand"

        # Search
        code_sa, _, _, _ = self.run_cli(
            ["search", "add", "--id", "kagi", "--title", "Kagi", "--url-template", "https://kagi.com/search?q=%s", "--shortcut", "k"]
        )
        self.assertEqual(code_sa, bootly.EXIT_OK)
        code_su, _, _, psu = self.run_cli(["search", "update", "kagi", "--title", "Kagi Search"])
        self.assertEqual(code_su, bootly.EXIT_OK)
        assert psu is not None and psu["data"]["engine"]["title"] == "Kagi Search"
        code_sd, _, _, _ = self.run_cli(["search", "default", "kagi"])
        self.assertEqual(code_sd, bootly.EXIT_OK)
        # Deleting default without --new-default fails with 5
        code_srm_fail, _, _, _ = self.run_cli(["search", "rm", "kagi"])
        self.assertEqual(code_srm_fail, bootly.EXIT_CONFLICT)
        # With --new-default succeeds
        code_srm_ok, _, _, psrm = self.run_cli(["search", "rm", "kagi", "--new-default", "bing"])
        self.assertEqual(code_srm_ok, bootly.EXIT_OK)
        assert psrm is not None and psrm["data"]["defaultEngineId"] == "bing"

    def test_backup_create_restore_and_rolling_prune(self) -> None:
        code, _, _, pb = self.run_cli(["backup", "create", "--label", "initial"])
        self.assertEqual(code, bootly.EXIT_OK)
        assert pb is not None
        snap_name = pb["data"]["filename"]

        # Mutate meta
        self.run_cli(["meta", "set", "--brand", "Changed Brand"])
        code_g1, _, _, pg1 = self.run_cli(["meta", "get"])
        self.assertEqual(code_g1, bootly.EXIT_OK)
        assert pg1 is not None and pg1["data"]["meta"]["brand"] == "Changed Brand"

        # Restore backup
        code_r, _, _, pr = self.run_cli(["backup", "restore", snap_name])
        self.assertEqual(code_r, bootly.EXIT_OK)
        assert pr is not None and pr["data"]["preRestoreBackup"] is not None

        code_g2, _, _, pg2 = self.run_cli(["meta", "get"])
        self.assertEqual(code_g2, bootly.EXIT_OK)
        assert pg2 is not None and pg2["data"]["meta"]["brand"] == "光溯星河 · Bootly"

        # Verify rolling cap (30 max)
        backups_dir = self.data_path.parent / "backups"
        for i in range(35):
            (backups_dir / f"bootly-20260101-0000{i:02d}-000.json").write_text("{}", encoding="utf-8")
        bootly.prune_backups(backups_dir, keep=30)
        remaining = list(backups_dir.glob("*.json"))
        self.assertEqual(len(remaining), 30)


class _MockIconHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return

    def do_GET(self) -> None:
        if self.path == "/":
            html_body = b'<html><head><link rel="apple-touch-icon" href="/icon.png"></head><body>Hi</body></html>'
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(html_body)))
            self.end_headers()
            self.wfile.write(html_body)
        elif self.path == "/icon.png":
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Content-Length", str(len(PNG_1X1_BYTES)))
            self.end_headers()
            self.wfile.write(PNG_1X1_BYTES)
        elif self.path == "/huge.png":
            big = b"\x89PNG\r\n\x1a\n" + (b"\x00" * (bootly.MAX_ICON_BYTES + 1024))
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Content-Length", str(len(big)))
            self.end_headers()
            self.wfile.write(big)
        elif self.path == "/not-image":
            body = b"<html>not an image</html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()


class TestIconFetchSSRFAndSync(BaseCLITest):
    def test_ssrf_blocks_private_loopback_link_local_and_bad_schemes(self) -> None:
        blocked_urls = [
            "http://127.0.0.1/favicon.ico",
            "http://localhost/favicon.ico",
            "http://169.254.169.254/latest/meta-data/",
            "http://10.0.0.1/icon.png",
            "http://192.168.1.1/icon.png",
            "http://172.16.0.1/icon.png",
            "http://[::1]/icon.png",
            "file:///etc/passwd",
            "javascript:alert(1)",
            "ftp://example.com/icon.png",
        ]
        for bad in blocked_urls:
            code, _, _, p = self.run_cli(["icon", "fetch", bad])
            self.assertEqual(code, bootly.EXIT_VALIDATION, f"Expected SSRF block for {bad}, got {code} {p}")
            assert p is not None and p["error"]["code"] == "SSRF_BLOCKED"

    def test_icon_fetch_discovery_size_cap_and_apply(self) -> None:
        server = http.server.HTTPServer(("127.0.0.1", 0), _MockIconHandler)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            # Blocked without --allow-private
            code_blk, _, _, _ = self.run_cli(["icon", "fetch", f"http://127.0.0.1:{port}/"])
            self.assertEqual(code_blk, bootly.EXIT_VALIDATION)

            # HTML favicon discovery + apply to site
            code_ok, _, _, pok = self.run_cli(
                ["icon", "fetch", f"http://127.0.0.1:{port}/", "--site", "siyuan", "--allow-private"]
            )
            self.assertEqual(code_ok, bootly.EXIT_OK, pok)
            assert pok is not None
            up = pok["data"]["uploadPath"]
            self.assertTrue(up.startswith("/uploads/icons/"))
            self.assertTrue((self.uploads_dir / up[len("/uploads/") :]).is_file())
            self.assertEqual(pok["data"]["appliedSiteId"], "siyuan")

            # Oversized asset (>2MB) rejected
            code_big, _, _, pbig = self.run_cli(
                ["icon", "fetch", f"http://127.0.0.1:{port}/huge.png", "--allow-private"]
            )
            self.assertEqual(code_big, bootly.EXIT_VALIDATION)
            assert pbig is not None and pbig["error"]["code"] == "ASSET_TOO_LARGE"

            # Non-image rejected
            code_ni, _, _, _ = self.run_cli(
                ["icon", "fetch", f"http://127.0.0.1:{port}/not-image", "--allow-private"]
            )
            self.assertEqual(code_ni, bootly.EXIT_RUNTIME)
        finally:
            server.shutdown()
            server.server_close()

    def test_sync_dry_run_and_validation_guard(self) -> None:
        sync_flags = [
            "--host",
            "example-host",
            "--port",
            "22",
            "--user",
            "deploy",
            "--remote-dir",
            "/var/www/bootly/shared",
        ]
        code_pull, _, _, pp = self.run_cli(["--dry-run", "sync", "pull", *sync_flags])
        self.assertEqual(code_pull, bootly.EXIT_OK)
        assert pp is not None and pp["data"]["dryRun"] is True
        self.assertIn("example-host", pp["data"]["remote"])

        code_push, _, _, ppush = self.run_cli(["--dry-run", "sync", "push", *sync_flags])
        self.assertEqual(code_push, bootly.EXIT_OK)
        assert ppush is not None and ppush["data"]["dryRun"] is True

        # Break local file -> sync push refuses even on dry-run
        (self.uploads_dir / "icons" / "blog.png").unlink()
        code_bad, _, _, _ = self.run_cli(["--dry-run", "sync", "push", *sync_flags])
        self.assertEqual(code_bad, bootly.EXIT_VALIDATION)

    def test_tarball_roundtrip_and_traversal_defense(self) -> None:
        tar_path = self.root / "uploads.tar.gz"
        packed = bootly._create_uploads_tarball(self.uploads_dir, tar_path)
        self.assertEqual(packed, 1)

        out_dir = self.root / "extracted_uploads"
        extracted = bootly._safe_extract_uploads_tarball(tar_path, out_dir)
        self.assertEqual(extracted, 1)
        self.assertTrue((out_dir / "icons" / "blog.png").is_file())

        # Malicious path traversal archive must be rejected
        evil_tar = self.root / "evil.tar.gz"
        with tarfile.open(str(evil_tar), "w:gz") as tf:
            info = tarfile.TarInfo(name="../escape.txt")
            data = b"pwned"
            info.size = len(data)
            tf.addfile(info, io.BytesIO(data))
        with self.assertRaises(bootly.BootlyError) as ctx:
            bootly._safe_extract_uploads_tarball(evil_tar, out_dir)
        self.assertEqual(ctx.exception.exit_code, bootly.EXIT_VALIDATION)

        # Malicious symlink archive must be rejected
        sym_tar = self.root / "sym.tar.gz"
        with tarfile.open(str(sym_tar), "w:gz") as tf:
            info = tarfile.TarInfo(name="icons/link.png")
            info.type = tarfile.SYMTYPE
            info.linkname = "/etc/passwd"
            tf.addfile(info)
        with self.assertRaises(bootly.BootlyError) as ctx2:
            bootly._safe_extract_uploads_tarball(sym_tar, out_dir)
        self.assertEqual(ctx2.exception.exit_code, bootly.EXIT_VALIDATION)

    def test_local_upload_allowlist_and_size_cap(self) -> None:
        # Reject disallowed extension on wallpaper upload
        bad_wp = self.root / "evil.html"
        bad_wp.write_text("<script>alert(1)</script>", encoding="utf-8")
        code_bad_wp, _, _, p_bad_wp = self.run_cli(["wallpaper", "set", "--type", "upload", "--value", str(bad_wp)])
        self.assertEqual(code_bad_wp, bootly.EXIT_VALIDATION)
        assert p_bad_wp is not None and "Unsupported wallpaper extension" in p_bad_wp["error"]["message"]

        # Reject disallowed extension on local icon upload
        bad_ico = self.root / "evil.sh"
        bad_ico.write_text("#!/bin/sh\necho hi\n", encoding="utf-8")
        code_bad_ico, _, _, p_bad_ico = self.run_cli(["icon", "set", "blog", str(bad_ico)])
        self.assertEqual(code_bad_ico, bootly.EXIT_VALIDATION)
        assert p_bad_ico is not None and "Unsupported icon extension" in p_bad_ico["error"]["message"]

        # Reject oversized local wallpaper (> MAX_WALLPAPER_BYTES)
        big_wp = self.root / "huge.png"
        big_wp.write_bytes(PNG_1X1_BYTES)
        with mock.patch.object(bootly, "MAX_WALLPAPER_BYTES", 10):
            code_big_wp, _, _, p_big_wp = self.run_cli(["wallpaper", "set", "--type", "upload", "--value", str(big_wp)])
            self.assertEqual(code_big_wp, bootly.EXIT_VALIDATION)
            assert p_big_wp is not None and "exceeds maximum size" in p_big_wp["error"]["message"]

    def test_resolve_paths_discovers_deploy_dir_shared(self) -> None:
        deploy_dir = self.root / "custom_site"
        fake_script = deploy_dir / "cli" / "bootly.py"
        shared_data = deploy_dir / "shared" / "data" / "bootly.json"
        fake_script.parent.mkdir(parents=True, exist_ok=True)
        fake_script.write_text("# stub\n", encoding="utf-8")
        shared_data.parent.mkdir(parents=True, exist_ok=True)
        shared_data.write_text("{}", encoding="utf-8")

        with tempfile.TemporaryDirectory(prefix="bootly-empty-cwd-") as unrelated_cwd:
            with mock.patch.dict(os.environ, {}, clear=False):
                for k in ("BOOTLY_DATA", "BOOTLY_DATA_DIR", "BOOTLY_UPLOADS"):
                    os.environ.pop(k, None)
                with mock.patch.object(bootly, "__file__", str(fake_script)):
                    old_cwd = os.getcwd()
                    try:
                        os.chdir(unrelated_cwd)
                        dp, up = bootly.resolve_paths()
                    finally:
                        os.chdir(old_cwd)
        self.assertEqual(dp, shared_data.resolve())
        self.assertEqual(up, (deploy_dir / "shared" / "uploads").resolve())


class TestSunPanelMigration(BaseCLITest):
    def _create_synthetic_snapshot(self, base: pathlib.Path) -> Tuple[pathlib.Path, pathlib.Path, pathlib.Path]:
        uploads = base / "sp_uploads"
        (uploads / "2024" / "2" / "19").mkdir(parents=True, exist_ok=True)
        (uploads / "2024" / "2" / "19" / "active.png").write_bytes(PNG_1X1_BYTES)
        (uploads / "2024" / "2" / "19" / "orphan.png").write_bytes(PNG_1X1_BYTES)
        b64 = base64.b64encode(PNG_1X1_BYTES).decode("ascii")

        export_data = {
            "groups": [
                {"id": 8, "icon": "x", "title": "APP", "description": "", "sort": 0, "deleted_at": None},
                {"id": 1, "icon": "x", "title": "快速链接", "description": "", "sort": 1, "deleted_at": None},
                {"id": 7, "icon": "x", "title": "工具项目", "description": "", "sort": 2, "deleted_at": None},
            ],
            "items": [
                {
                    "id": 1,
                    "title": "Uptime Kuma",
                    "url": "https://uptime.tsio.top/",
                    "lan_url": "",
                    "description": "监控",
                    "open_method": 2,
                    "sort": 1,
                    "item_icon_group_id": 1,
                    "deleted_at": None,
                    "icon_parsed": {
                        "itemType": 2,
                        "src": "/uploads/2024/2/19//active.png",
                        "text": "",
                        "backgroundColor": "#2a2a2a6b",
                    },
                },
                {
                    "id": 2,
                    "title": "ESPHome(内网)",
                    "url": "http://server:6052",
                    "lan_url": "http://server:6052",
                    "description": "ESPHome",
                    "open_method": 2,
                    "sort": 2,
                    "item_icon_group_id": 1,
                    "deleted_at": None,
                    "icon_parsed": {"itemType": 1, "src": "", "text": "ESP", "backgroundColor": "#2a2a2a6b"},
                },
                {
                    "id": 3,
                    "title": "Uptime Kuma",
                    "url": "https://github.com/louislam/uptime-kuma",
                    "lan_url": "",
                    "description": "Upstream",
                    "open_method": 2,
                    "sort": 1,
                    "item_icon_group_id": 7,
                    "deleted_at": None,
                    "icon_parsed": {"itemType": 2, "src": f"data:image/png;base64,{b64}", "text": "", "backgroundColor": ""},
                },
                {
                    "id": 4,
                    "title": "Markr",
                    "url": "https://markr.tsio.top/",
                    "lan_url": "",
                    "description": "Docs",
                    "open_method": 2,
                    "sort": 3,
                    "item_icon_group_id": 1,
                    "deleted_at": None,
                    "icon_parsed": {
                        "itemType": 3,
                        "src": "/uploads/stale.png",
                        "text": "mdi:bookmark",
                        "backgroundColor": "#2a2a2a6b",
                    },
                },
            ],
            "user_config": [{"user_id": 1, "panel_json": {"clockShowSecond": True, "netModeChangeButtonShow": True}}],
            "module_config": [],
        }

        json_path = base / "exported_data.json"
        json_path.write_text(json.dumps(export_data, ensure_ascii=False), encoding="utf-8")

        db_path = base / "database.db"
        con = sqlite3.connect(str(db_path))
        con.execute("CREATE TABLE item_icon_group (id INT, icon TEXT, title TEXT, description TEXT, sort INT, deleted_at TEXT)")
        con.execute(
            "CREATE TABLE item_icon (id INT, icon_json TEXT, title TEXT, url TEXT, lan_url TEXT, description TEXT, open_method INT, sort INT, item_icon_group_id INT, deleted_at TEXT)"
        )
        con.execute("CREATE TABLE user_config (user_id INT, panel_json TEXT, search_engine_json TEXT)")
        con.execute("CREATE TABLE module_config (id INT, name TEXT, value_json TEXT)")
        for g in export_data["groups"]:
            con.execute(
                "INSERT INTO item_icon_group VALUES (?, ?, ?, ?, ?, ?)",
                (g["id"], g["icon"], g["title"], g["description"], g["sort"], g["deleted_at"]),
            )
        for it in export_data["items"]:
            con.execute(
                "INSERT INTO item_icon VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    it["id"],
                    json.dumps(it["icon_parsed"]),
                    it["title"],
                    it["url"],
                    it["lan_url"],
                    it["description"],
                    it["open_method"],
                    it["sort"],
                    it["item_icon_group_id"],
                    it["deleted_at"],
                ),
            )
        con.execute("INSERT INTO user_config VALUES (1, ?, NULL)", (json.dumps(export_data["user_config"][0]["panel_json"]),))
        con.commit()
        con.close()
        return json_path, db_path, uploads

    def test_synthetic_migration_json_and_sqlite_idempotent(self) -> None:
        json_src, db_src, uploads_src = self._create_synthetic_snapshot(self.root)
        dst_data = self.root / "out" / "data" / "bootly.json"
        dst_uploads = self.root / "out" / "uploads"

        for src in (json_src, db_src):
            code, _, _, p = self.run_cli(
                [
                    "--data",
                    str(dst_data),
                    "--uploads",
                    str(dst_uploads),
                    "migrate-sunpanel",
                    str(src),
                    "--uploads-src",
                    str(uploads_src),
                ],
                use_temp_paths=False,
            )
            self.assertEqual(code, bootly.EXIT_OK, p)
            assert p is not None
            self.assertEqual(p["data"]["groups"], 2)
            self.assertEqual(p["data"]["droppedGroups"], ["APP"])
            self.assertEqual(p["data"]["items"], 4)
            self.assertEqual(p["data"]["copiedUploadFiles"], 2)  # active.png + decoded base64

            # Orphan file must NOT be copied
            self.assertFalse((dst_uploads / "2024" / "2" / "19" / "orphan.png").exists())

            migrated = json.loads(dst_data.read_text(encoding="utf-8"))
            by_id = {i["id"]: i for i in migrated["items"]}
            self.assertIn("uptime-tsio-top", by_id)
            self.assertIn("uptime-kuma-github", by_id)
            self.assertEqual(by_id["uptime-tsio-top"]["icon"]["value"], "/uploads/2024/2/19/active.png")
            self.assertIsNone(by_id["uptime-tsio-top"]["icon"]["bg"])
            self.assertTrue(by_id["esphome"]["lanOnly"])
            self.assertEqual(by_id["markr-tsio"]["icon"]["type"], "iconify")
            self.assertEqual(by_id["markr-tsio"]["icon"]["value"], "mdi:bookmark")

            # Validate strict with --check-files
            code_v, _, _, pv = self.run_cli(
                ["--data", str(dst_data), "--uploads", str(dst_uploads), "validate", "--check-files", "--strict"],
                use_temp_paths=False,
            )
            self.assertEqual(code_v, bootly.EXIT_OK, pv)

    def test_real_sunpanel_snapshot_if_present(self) -> None:
        if REAL_SNAPSHOT_DIR is None:
            self.skipTest("BOOTLY_TEST_SUNPANEL_SNAPSHOT not set")
        json_src = REAL_SNAPSHOT_DIR / "exported_data.json"
        db_src = REAL_SNAPSHOT_DIR / "database.db"
        uploads_src = REAL_SNAPSHOT_DIR / "uploads"
        if not json_src.is_file() or not uploads_src.is_dir():
            self.skipTest("Local Sun-Panel snapshot not available in this environment")

        for label, src in (("json", json_src), ("sqlite", db_src)):
            dst_data = self.root / f"real_{label}" / "data" / "bootly.json"
            dst_uploads = self.root / f"real_{label}" / "uploads"
            code, _, _, p = self.run_cli(
                [
                    "--data",
                    str(dst_data),
                    "--uploads",
                    str(dst_uploads),
                    "migrate-sunpanel",
                    str(src),
                    "--uploads-src",
                    str(uploads_src),
                ],
                use_temp_paths=False,
            )
            self.assertEqual(code, bootly.EXIT_OK, p)
            assert p is not None
            self.assertEqual(p["data"]["groups"], 11)
            self.assertEqual(p["data"]["items"], 125)
            self.assertEqual(p["data"]["droppedGroups"], ["APP"])
            self.assertEqual(p["data"]["copiedUploadFiles"], 85)


VALID_LUMEN_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">\n'
    '  <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.25" class="lm-muted" />\n'
    '  <path d="M5 12H9L11 7.5L13.5 16.5L15.5 12H19" pathLength="1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="lm-k-draw" />\n'
    '  <circle cx="19" cy="12" r="1.3" fill="currentColor" class="lm-accent lm-k-pulse" />\n'
    '</svg>\n'
)

VALID_BRAND_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">\n'
    '  <circle cx="12" cy="12" r="8.5" fill="#22c55e" fill-opacity="0.22" stroke="#22c55e" stroke-width="1.5" stroke-opacity="0.95" />\n'
    '  <path d="M5.5 12H8.4L10.2 8L12.6 16.2L14.8 10.5L16.2 12H18.5" pathLength="1" stroke="#22c55e" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="lm-k-draw" />\n'
    '  <circle cx="18.5" cy="12" r="1.3" fill="#22c55e" class="lm-k-pulse" />\n'
    '</svg>\n'
)


class TestLumenMatrixIcons(BaseCLITest):
    def test_icon_spec_and_canonical_examples(self) -> None:
        code, _, _, payload = self.run_cli(["icon", "spec"], use_temp_paths=False)
        self.assertEqual(code, bootly.EXIT_OK, payload)
        assert payload is not None and payload["ok"]
        spec = payload["data"]
        self.assertEqual(spec["specVersion"], "lumen-matrix-01")
        self.assertEqual(spec["canvas"]["viewBox"], "0 0 24 24")
        self.assertEqual(len(spec["examples"]), 3)
        self.assertEqual([e["id"] for e in spec["examples"]], ["blog-cosmos", "uptime-kuma", "siyuan-note"])
        self.assertIn("lm-k-draw", spec["classes"]["kinetic"])
        self.assertIn("lm-accent", spec["classes"]["tone"])

        for ex in spec["examples"]:
            res = bootly.validate_lumen_svg(ex["svg"], strict=True)
            self.assertTrue(res["valid"], f"Canonical example {ex['id']} failed strict validation: {res}")
            self.assertTrue(len(res["brandColors"]) >= 1)
            self.assertEqual(res["primaryBrandColor"], ex["brandColor"])
            self.assertTrue(len(res["kineticHooks"]) >= 1)

        # Human-readable output smoke test
        code_h, out_h, _, _ = self.run_cli(["icon", "spec"], use_temp_paths=False, json_flag=False)
        self.assertEqual(code_h, bootly.EXIT_OK)
        self.assertIn("Lumen Matrix 01", out_h)

    def test_icon_validate_accepts_valid_and_rejects_malicious_or_noncompliant(self) -> None:
        good_path = self.root / "good.svg"
        good_path.write_text(VALID_LUMEN_SVG, encoding="utf-8")

        code, _, _, p = self.run_cli(["icon", "validate", str(good_path), "--strict"], use_temp_paths=False)
        self.assertEqual(code, bootly.EXIT_OK, p)
        assert p is not None and p["data"]["valid"] is True
        self.assertEqual(p["data"]["accentCount"], 1)
        self.assertEqual(p["data"]["kineticHooks"], ["lm-k-draw", "lm-k-pulse"])

        # Brand-colored SVG with mid-luminance #RRGGBB + fill-opacity/stroke-opacity passes --strict even without .lm-accent
        brand_path = self.root / "brand.svg"
        brand_path.write_text(VALID_BRAND_SVG, encoding="utf-8")
        c_brand, _, _, p_brand = self.run_cli(["icon", "validate", str(brand_path), "--strict"], use_temp_paths=False)
        self.assertEqual(c_brand, bootly.EXIT_OK, p_brand)
        assert p_brand is not None and p_brand["data"]["valid"] is True
        self.assertEqual(p_brand["data"]["primaryBrandColor"], "#22c55e")
        self.assertEqual(p_brand["data"]["brandColors"], ["#22c55e"])
        self.assertEqual(p_brand["data"]["accentCount"], 0)

        # Stdin validation via '-'
        with mock.patch.object(sys, "stdin", io.StringIO(VALID_LUMEN_SVG)):
            code_in, _, _, pin = self.run_cli(["icon", "validate", "-", "--strict"], use_temp_paths=False)
            self.assertEqual(code_in, bootly.EXIT_OK, pin)
            assert pin is not None and pin["data"]["path"] == "<stdin>"

        bad_cases = [
            (
                "script-tag",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><script>alert(1)</script><circle cx="12" cy="12" r="2" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_FORBIDDEN_ELEMENT",
            ),
            (
                "style-tag",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><style>circle{fill:red}</style><circle cx="12" cy="12" r="2" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_FORBIDDEN_ELEMENT",
            ),
            (
                "foreign-object",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><foreignObject x="2" y="2" width="10" height="10"/></svg>',
                "SVG_FORBIDDEN_ELEMENT",
            ),
            (
                "onclick-handler",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" onclick="alert(1)" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_FORBIDDEN_ATTR",
            ),
            (
                "inline-style-attr",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" style="fill:red" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_FORBIDDEN_ATTR",
            ),
            (
                "hardcoded-named-color",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="red" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_HARDCODED_COLOR",
            ),
            (
                "hardcoded-short-hex",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="#f00" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_HARDCODED_COLOR",
            ),
            (
                "hardcoded-rgb",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" stroke="rgb(255,0,0)" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_HARDCODED_COLOR",
            ),
            (
                "hardcoded-hsl",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" stroke="hsl(120,50%,50%)" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_HARDCODED_COLOR",
            ),
            (
                "url-fill",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="url(#grad)" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_UNSAFE_VALUE",
            ),
            (
                "invalid-fill-opacity",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="#22c55e" fill-opacity="1.5" class="lm-k-pulse"/></svg>',
                "SVG_INVALID_OPACITY",
            ),
            (
                "bad-viewbox",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><circle cx="12" cy="12" r="4" fill="currentColor" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_INVALID_VIEWBOX",
            ),
            (
                "doctype-xxe",
                '<!DOCTYPE svg [<!ENTITY xxe "boom">]><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4"/></svg>',
                "SVG_UNSAFE_XML",
            ),
            (
                "xml-stylesheet-pi",
                '<?xml-stylesheet type="text/css" href="evil.css"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4"/></svg>',
                "SVG_UNSAFE_XML",
            ),
            (
                "invalid-class",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" fill="currentColor" class="custom-rogue"/></svg>',
                "SVG_INVALID_CLASS",
            ),
            (
                "draw-missing-pathlength",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M4 12H20" stroke="currentColor" stroke-width="1.5" class="lm-accent lm-k-draw"/></svg>',
                "SVG_DRAW_MISSING_PATHLENGTH",
            ),
            (
                "invalid-transform",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4" transform="matrix(1 0 0 1 0 0)" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_INVALID_TRANSFORM",
            ),
            (
                "oversized-svg",
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><!-- ' + ("A" * 9000) + ' --><circle cx="12" cy="12" r="4" fill="currentColor" class="lm-accent lm-k-pulse"/></svg>',
                "SVG_SIZE_EXCEEDED",
            ),
        ]

        for label, bad_svg, expected_code in bad_cases:
            bad_file = self.root / f"{label}.svg"
            bad_file.write_text(bad_svg, encoding="utf-8")
            c_bad, _, _, p_bad = self.run_cli(["icon", "validate", str(bad_file)], use_temp_paths=False)
            self.assertEqual(c_bad, bootly.EXIT_VALIDATION, f"Case {label} unexpectedly succeeded: {p_bad}")
            assert p_bad is not None and not p_bad["ok"]
            joined = "\n".join(p_bad["error"]["details"])
            self.assertIn(expected_code, joined, f"Case {label} missing {expected_code}: {joined}")

        # Extreme near-black (#000000) and near-white (#ffffff) warn in default mode and FAIL under --strict
        for extreme_label, extreme_hex in (("near-black", "#000000"), ("near-white", "#ffffff")):
            ext_svg = (
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">'
                f'<circle cx="12" cy="12" r="6" stroke="{extreme_hex}" stroke-width="1.5" class="lm-k-spin" />'
                '<circle cx="12" cy="12" r="1.4" fill="#3b82f6" class="lm-k-pulse" />'
                '</svg>'
            )
            ef = self.root / f"{extreme_label}.svg"
            ef.write_text(ext_svg, encoding="utf-8")
            c_ew, _, _, p_ew = self.run_cli(["icon", "validate", str(ef)], use_temp_paths=False)
            self.assertEqual(c_ew, bootly.EXIT_OK, p_ew)
            assert p_ew is not None and any(extreme_label in w.lower() for w in p_ew["warnings"])

            c_es, _, _, p_es = self.run_cli(["icon", "validate", str(ef), "--strict"], use_temp_paths=False)
            self.assertEqual(c_es, bootly.EXIT_VALIDATION)
            assert p_es is not None and any(extreme_label in d.lower() for d in p_es["error"]["details"])

        # Missing BOTH brand hex AND lm-accent warns in default mode and fails under --strict
        no_accent_svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">'
            '<circle cx="12" cy="12" r="6" stroke="currentColor" stroke-width="1.5" class="lm-k-spin" />'
            '</svg>'
        )
        na_file = self.root / "no-accent.svg"
        na_file.write_text(no_accent_svg, encoding="utf-8")
        c_warn, _, _, p_warn = self.run_cli(["icon", "validate", str(na_file)], use_temp_paths=False)
        self.assertEqual(c_warn, bootly.EXIT_OK, p_warn)
        assert p_warn is not None and any("lm-accent" in w for w in p_warn["warnings"])

        c_strict, _, _, p_strict = self.run_cli(["icon", "validate", str(na_file), "--strict"], use_temp_paths=False)
        self.assertEqual(c_strict, bootly.EXIT_VALIDATION)
        assert p_strict is not None and any("lm-accent" in d for d in p_strict["error"]["details"])

    def test_icon_set_and_site_add_update_with_svg(self) -> None:
        # Dry run icon set --svg-inline does not write glyph
        c_dry, _, _, p_dry = self.run_cli(["--dry-run", "icon", "set", "blog", "--svg-inline", VALID_LUMEN_SVG])
        self.assertEqual(c_dry, bootly.EXIT_OK, p_dry)
        self.assertFalse((self.uploads_dir / "glyphs" / "blog.svg").exists())

        # Real icon set --svg-inline (monochrome currentColor, no explicit --brand-color)
        c_set, _, _, p_set = self.run_cli(["icon", "set", "blog", "--svg-inline", VALID_LUMEN_SVG, "--strict"])
        self.assertEqual(c_set, bootly.EXIT_OK, p_set)
        assert p_set is not None
        self.assertEqual(p_set["data"]["icon"], {"type": "svg", "value": "/uploads/glyphs/blog.svg", "bg": None})
        self.assertTrue((self.uploads_dir / "glyphs" / "blog.svg").is_file())

        # Real icon set --svg-file with brand-colored SVG auto-detects icon.color
        svg_src = self.root / "siyuan_custom.svg"
        svg_src.write_text(VALID_BRAND_SVG, encoding="utf-8")
        c_f, _, _, p_f = self.run_cli(["icon", "set", "siyuan", "--svg-file", str(svg_src), "--strict"])
        self.assertEqual(c_f, bootly.EXIT_OK, p_f)
        assert p_f is not None
        self.assertEqual(
            p_f["data"]["icon"],
            {"type": "svg", "value": "/uploads/glyphs/siyuan.svg", "bg": None, "color": "#22c55e"},
        )
        self.assertTrue((self.uploads_dir / "glyphs" / "siyuan.svg").is_file())

        # site add --svg-inline with explicit --brand-color override
        c_add, _, _, p_add = self.run_cli(
            [
                "site",
                "add",
                "--group",
                "tools",
                "--id",
                "grafana",
                "--title",
                "Grafana",
                "--url",
                "https://grafana.tsio.top",
                "--desc",
                "Observability",
                "--svg-inline",
                VALID_BRAND_SVG,
                "--brand-color",
                "#F97316",
                "--strict",
            ]
        )
        self.assertEqual(c_add, bootly.EXIT_OK, p_add)
        assert p_add is not None
        self.assertEqual(
            p_add["data"]["site"]["icon"],
            {"type": "svg", "value": "/uploads/glyphs/grafana.svg", "bg": None, "color": "#f97316"},
        )
        self.assertTrue((self.uploads_dir / "glyphs" / "grafana.svg").is_file())

        # Invalid --brand-color rejected
        c_bad_col, _, _, _ = self.run_cli(
            ["site", "update", "grafana", "--brand-color", "orange"]
        )
        self.assertEqual(c_bad_col, bootly.EXIT_VALIDATION)

        # site add with bad URL + valid SVG fails atomically without creating orphan glyph
        c_bad_url, _, _, _ = self.run_cli(
            [
                "site",
                "add",
                "--group",
                "tools",
                "--id",
                "broken-site",
                "--title",
                "Broken",
                "--url",
                "javascript:alert(1)",
                "--svg-inline",
                VALID_LUMEN_SVG,
            ]
        )
        self.assertEqual(c_bad_url, bootly.EXIT_VALIDATION)
        self.assertFalse((self.uploads_dir / "glyphs" / "broken-site.svg").exists())

        # Conflicting flags rejected with EXIT_USAGE
        c_conf, _, _, _ = self.run_cli(
            [
                "site",
                "add",
                "--group",
                "tools",
                "--id",
                "conflict",
                "--title",
                "Conflict",
                "--url",
                "https://example.com",
                "--svg-inline",
                VALID_LUMEN_SVG,
                "--fetch-icon",
            ]
        )
        self.assertEqual(c_conf, bootly.EXIT_USAGE)

        # site update --svg-file auto-detects brand color; then explicit --brand-color updates it
        c_upd, _, _, p_upd = self.run_cli(["site", "update", "esphome", "--svg-file", str(svg_src), "--strict"])
        self.assertEqual(c_upd, bootly.EXIT_OK, p_upd)
        assert p_upd is not None
        self.assertEqual(
            p_upd["data"]["site"]["icon"],
            {"type": "svg", "value": "/uploads/glyphs/esphome.svg", "bg": None, "color": "#22c55e"},
        )
        c_upd2, _, _, p_upd2 = self.run_cli(["site", "update", "esphome", "--brand-color", "#38bdf8"])
        self.assertEqual(c_upd2, bootly.EXIT_OK, p_upd2)
        assert p_upd2 is not None and p_upd2["data"]["site"]["icon"]["color"] == "#38bdf8"

        # icon audit passes 4/4 SVG sites cleanly
        c_aud, _, _, p_aud = self.run_cli(["icon", "audit", "--strict"])
        self.assertEqual(c_aud, bootly.EXIT_OK, p_aud)
        assert p_aud is not None
        self.assertTrue(p_aud["data"]["passed"])
        self.assertEqual(p_aud["data"]["counts"]["svg"], 4)
        self.assertEqual(p_aud["data"]["svgValidCount"], 4)
        self.assertEqual(p_aud["data"]["svgInvalidCount"], 0)

        # Remove old unused blog.png so validate --check-files --strict has zero orphans
        (self.uploads_dir / "icons" / "blog.png").unlink()
        c_val, _, _, p_val = self.run_cli(["validate", "--check-files", "--strict"])
        self.assertEqual(c_val, bootly.EXIT_OK, p_val)

        # Corrupt one SVG on disk with disallowed rgb() color -> both icon audit and validate --check-files catch it
        (self.uploads_dir / "glyphs" / "grafana.svg").write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" fill="rgb(255,0,0)"/></svg>',
            encoding="utf-8",
        )
        c_aud2, _, _, p_aud2 = self.run_cli(["icon", "audit"])
        self.assertEqual(c_aud2, bootly.EXIT_OK)
        assert p_aud2 is not None
        self.assertFalse(p_aud2["data"]["passed"])
        self.assertEqual(p_aud2["data"]["svgInvalidCount"], 1)
        self.assertEqual(p_aud2["data"]["svgInvalid"][0]["id"], "grafana")

        c_val2, _, _, p_val2 = self.run_cli(["validate", "--check-files", "--strict"])
        self.assertEqual(c_val2, bootly.EXIT_VALIDATION)
        assert p_val2 is not None and any("SVG_HARDCODED_COLOR" in d for d in p_val2["error"]["details"])


class TestLauncherSmoke(unittest.TestCase):
    def test_bin_launcher_runs(self) -> None:
        if os.name == "nt":
            cmd = [str(REPO_ROOT / "bin" / "bootly.cmd"), "--version", "--json"]
        else:
            cmd = [sys.executable, str(REPO_ROOT / "bin" / "bootly"), "--version", "--json"]
        proc = subprocess.run(cmd, capture_output=True, text=True, check=False)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        payload = json.loads(proc.stdout)
        self.assertTrue(payload["ok"])
        self.assertEqual(payload["data"]["version"], bootly.__version__)


if __name__ == "__main__":
    unittest.main()
