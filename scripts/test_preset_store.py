#!/usr/bin/env python3
"""B1 variations store: name helpers, catalog skip, and the new endpoints.

Starts the worktree server.py on a free port (prefers 8777; never 8765, 8766,
8080, 8090, 8081, 8082, or 8084) with temp patch roots, then stops only that
process.
"""
from __future__ import annotations

import json
import os
import socket
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts"))

from preset_variations import (  # noqa: E402
    next_auto_variation_name,
    next_untitled_preset_name,
    sanitize_preset_name,
    validate_existing_stem,
)
from rebuild_page_patches_index import build_catalog  # noqa: E402

FORBIDDEN_PORTS = {8765, 8766, 8080, 8090, 8081, 8082, 8084}
MIN_PATCH = {
    "format": {"kind": "soemdsp-sandbox-node-patch", "version": 1},
    "nodes": [],
    "info": {"name": "test"},
}


def check(cond: bool, message: str) -> None:
    if not cond:
        raise AssertionError(message)


def write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def test_helpers() -> None:
    check(sanitize_preset_name("  Bright  ") == "Bright", "trim works")
    check(sanitize_preset_name("bad/name") == "badname", "slash is stripped")
    check(sanitize_preset_name("a:b*c?d") == "abcd", "forbidden chars are stripped")
    check(sanitize_preset_name("has..dots") == "", ".. is rejected")
    check(sanitize_preset_name("CON") == "", "reserved CON is rejected")
    check(sanitize_preset_name("com1") == "", "reserved com1 is rejected")
    check(sanitize_preset_name("x" * 80) == "x" * 64, "new names cap at 64")
    check(validate_existing_stem("Untitled 1") == "Untitled 1", "spaces stay in existing stems")
    check(validate_existing_stem("../secret") == "", "traversal stem is rejected")
    check(validate_existing_stem("foo/bar") == "", "slash stem is rejected")
    check(next_auto_variation_name(["1", "3", "Bright"]) == "2", "auto-name fills the gap")
    check(next_auto_variation_name([]) == "1", "auto-name starts at 1")
    check(next_untitled_preset_name(["Init", "untitled 1", "Untitled 2"]) == "Untitled 3", "untitled skips used")
    check(next_untitled_preset_name([]) == "Untitled 1", "untitled starts at 1")
    print("ok  name helpers")


def test_catalog() -> None:
    with tempfile.TemporaryDirectory() as raw:
        patches = Path(raw)
        write_json(patches / "init.json", {**MIN_PATCH, "info": {"name": "Init"}})
        write_json(patches / "mypresets.json", {**MIN_PATCH, "info": {"name": "My Presets"}})
        write_json(
            patches / "mypresets__variations" / "mypresets__Bright.json",
            {**MIN_PATCH, "info": {"name": "Bright"}},
        )
        write_json(
            patches / "mypresets__variations" / "mypresets__1.json",
            {**MIN_PATCH, "info": {"name": "1"}},
        )
        write_json(patches / "foley" / "callnow.json", {**MIN_PATCH, "info": {"name": "Call Now"}})
        write_json(
            patches / "foley" / "callnow__variations" / "callnow__Dark.json",
            {**MIN_PATCH, "info": {"name": "Dark"}},
        )
        catalog = build_catalog(patches)
        slugs = [entry["slug"] for entry in catalog["patches"]]
        check("mypresets__variations" not in slugs, "root variations folder is not a catalog folder")
        check(
            all("variations" not in slug for slug in slugs),
            "no catalog slug is a variations path",
        )
        by_slug = {entry["slug"]: entry for entry in catalog["patches"]}
        check(by_slug["mypresets"]["variations"] == ["1", "Bright"], "root patch lists variation names naturally")
        check(by_slug["foley/callnow"]["variations"] == ["Dark"], "folder patch lists sibling variations")
        check("variations" not in by_slug["init"], "a patch with no variations omits the key")
        print("ok  catalog skips __variations and lists names")


def port_free(port: int) -> bool:
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        sock.bind(("127.0.0.1", port))
        return True
    except OSError:
        return False
    finally:
        sock.close()


def pick_port() -> int:
    if 8777 not in FORBIDDEN_PORTS and port_free(8777):
        return 8777
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    sock.close()
    if port in FORBIDDEN_PORTS:
        raise RuntimeError(f"landed on reserved port {port}")
    return port


def http_json(url: str, payload: dict | None = None, method: str | None = None) -> tuple[int, dict]:
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
        method = method or "POST"
    request = urllib.request.Request(url, data=data, headers=headers, method=method or "GET")
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            body = response.read().decode("utf-8")
            parsed = json.loads(body) if body else {}
            return response.status, parsed
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8")
        try:
            parsed = json.loads(body) if body else {}
        except json.JSONDecodeError:
            parsed = {"ok": False, "error": body}
        return exc.code, parsed


def http_text(url: str) -> tuple[int, str]:
    request = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            return response.status, response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read().decode("utf-8")


def wait_for_server(url: str, process) -> None:
    for _ in range(80):
        if process.poll() is not None:
            raise RuntimeError(f"server exited early with {process.returncode}")
        try:
            with urllib.request.urlopen(url, timeout=1) as response:
                if response.status == 200:
                    return
        except OSError:
            time.sleep(0.1)
    raise RuntimeError("server did not start in time")


def test_endpoints() -> None:
    import subprocess

    python = sys.executable
    with tempfile.TemporaryDirectory() as raw:
        tmp = Path(raw)
        shipped = tmp / "patches"
        saved = tmp / "saved-patches"
        write_json(shipped / "mypresets.json", {**MIN_PATCH, "info": {"name": "My Presets"}})
        write_json(
            shipped / "mypresets__variations" / "mypresets__Bright.json",
            {**MIN_PATCH, "info": {"name": "Factory Bright"}, "nodes": [{"id": "factory"}]},
        )
        write_json(saved / "mypresets.json", {**MIN_PATCH, "info": {"name": "My Presets user"}})
        port = pick_port()
        env = os.environ.copy()
        env["SOEMDSP_PAGE_PATCHES"] = str(shipped)
        env["SOEMDSP_SAVED_PATCHES"] = str(saved)
        process = subprocess.Popen(
            [python, str(ROOT / "server.py"), "--host", "127.0.0.1", "--port", str(port)],
            cwd=str(ROOT),
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        base = f"http://127.0.0.1:{port}"
        try:
            wait_for_server(f"{base}/", process)

            status, listed = http_json(f"{base}/api/variations?base=mypresets")
            check(status == 200 and listed.get("ok") is True, f"list factory: {listed}")
            by_name = {item["name"]: item for item in listed["variations"]}
            check(by_name["Bright"]["source"] == "factory", "factory Bright is listed")

            user_bright = {**MIN_PATCH, "info": {"name": "User Bright"}, "nodes": [{"id": "user"}]}
            status, saved_result = http_json(
                f"{base}/api/variations/save?base=mypresets&name=Bright",
                user_bright,
            )
            check(status == 200 and saved_result.get("ok") is True, f"save user Bright: {saved_result}")
            check(saved_result.get("name") == "Bright", "saved name is Bright")

            status, listed = http_json(f"{base}/api/variations?base=mypresets")
            by_name = {item["name"]: item for item in listed["variations"]}
            check(by_name["Bright"]["source"] == "user", "user Bright wins over factory")

            status, body = http_text(f"{base}/api/variations/file?base=mypresets&name=Bright")
            check(status == 200, "load user file")
            check(json.loads(body)["nodes"][0]["id"] == "user", "loaded the user copy")

            status, again = http_json(
                f"{base}/api/variations/save?base=mypresets&name=Bright",
                user_bright,
            )
            check(status == 409 and again.get("ok") is False, "save without overwrite is refused")

            status, conflict = http_json(
                f"{base}/api/variations/save?base=mypresets&name=Bright&overwrite=1",
                user_bright,
            )
            check(status == 409 and conflict.get("conflict") is True, "overwrite needs expectedMtimeMs")

            status, auto = http_json(f"{base}/api/variations/save?base=mypresets", {**MIN_PATCH, "info": {"name": "Auto"}})
            check(status == 200 and auto.get("name") == "1", f"auto-number is 1, got {auto}")

            status, renamed = http_json(
                f"{base}/api/variations/rename?base=mypresets&name=1&newName=Dark",
                method="POST",
            )
            check(status == 200 and renamed.get("ok") is True, f"rename 1 -> Dark: {renamed}")
            check(renamed.get("name") == "Dark", "rename returns the new name")

            status, listed = http_json(f"{base}/api/variations?base=mypresets")
            names = [item["name"] for item in listed["variations"]]
            check("Dark" in names and "1" not in names, f"renamed list {names}")

            status, removed = http_json(
                f"{base}/api/variations/remove?base=mypresets&name=Dark",
                method="POST",
            )
            check(status == 200 and removed.get("ok") is True, f"remove Dark: {removed}")

            status, missing = http_text(f"{base}/api/variations/file?base=mypresets&name=Dark")
            check(status == 404, "removed variation is gone")

            status, bad = http_json(f"{base}/api/variations?base=../secret")
            check(status == 400 and bad.get("ok") is False, "traversal base is rejected")
            status, bad_name = http_json(
                f"{base}/api/variations/save?base=mypresets&name=..%2Fsecret",
                MIN_PATCH,
            )
            check(status == 400 and bad_name.get("ok") is False, "traversal name is rejected")

            write_json(saved / "Parent.json", {**MIN_PATCH, "info": {"name": "Parent"}})
            status, child = http_json(
                f"{base}/api/variations/save?base=Parent&name=A",
                {**MIN_PATCH, "info": {"name": "A"}},
            )
            check(status == 200 and child.get("ok") is True, f"save Parent/A: {child}")
            status, preset_renamed = http_json(
                f"{base}/api/patches/rename?filename=Parent.json&name=Child",
                method="POST",
            )
            check(status == 200 and preset_renamed.get("ok") is True, f"rename preset: {preset_renamed}")
            check((saved / "Child.json").is_file(), "renamed preset file exists")
            check(not (saved / "Parent.json").exists(), "old preset file is gone")
            check((saved / "Child__variations" / "Child__A.json").is_file(), "variations folder and prefix renamed together")
            check(not (saved / "Parent__variations").exists(), "old variations folder is gone")

            status, preset_removed = http_json(
                f"{base}/api/patches/remove?filename=Child.json",
                method="POST",
            )
            check(status == 200 and preset_removed.get("ok") is True, f"remove preset: {preset_removed}")
            check(not (saved / "Child.json").exists(), "removed preset file is gone")
            check(not (saved / "Child__variations").exists(), "removed variations folder is gone")

            # factory Bright is still listed after the user copy was overwritten then left in place
            status, listed = http_json(f"{base}/api/variations?base=mypresets")
            by_name = {item["name"]: item for item in listed["variations"]}
            check(by_name["Bright"]["source"] == "user", "user Bright remains")

            print(f"ok  endpoints on port {port}")
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)


def main() -> int:
    test_helpers()
    test_catalog()
    test_endpoints()
    print("ok  test_preset_store")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
