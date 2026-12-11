#!/usr/bin/env python3
"""Fail when public routes render internal week or milestone labels.

Provenance: D-031. This QA check is AI-assisted dashboard tooling.

The check uses headless Chrome to load the built Next app, waits for the
client-rendered API content, strips markup, and searches only visible text.
"""

from __future__ import annotations

import argparse
import html
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FRONTEND = ROOT / "frontend"
DEFAULT_BASE = "http://127.0.0.1:3000"
DEFAULT_API = "http://127.0.0.1:8000/api/health"
ROUTES = [
    "/",
    "/overview",
    "/disease",
    "/candidates",
    "/models",
    "/scoring",
    "/about",
    "/router",
]
CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    "google-chrome",
    "chromium",
    "chrome",
]
BANNED = [
    (re.compile(r"\bWeek\s*1[012]\b", re.IGNORECASE), "internal week label"),
    (re.compile(r"\bresearch\s+12\b", re.IGNORECASE), "research checkpoint"),
    (re.compile(r"\bM[0-3]\b"), "internal milestone label"),
    (re.compile(r"DESIGN\s+FOUNDATION", re.IGNORECASE), "design scaffold"),
]


def find_chrome() -> str:
    for candidate in CHROME_CANDIDATES:
        if Path(candidate).exists() or shutil.which(candidate):
            return candidate
    raise SystemExit("No Chrome/Edge found for the public-text check")


def get_status(url: str, timeout: float = 5.0) -> int:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as response:
            return response.status
    except urllib.error.HTTPError as exc:
        return exc.code
    except OSError:
        return 0


def wait_for(url: str, timeout: float = 45.0) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if get_status(url, timeout=2.0):
            return
        time.sleep(0.5)
    raise SystemExit(f"Timed out waiting for {url}")


def start_server(port: int) -> subprocess.Popen[str]:
    build_id = FRONTEND / ".next" / "BUILD_ID"
    if not build_id.exists():
        raise SystemExit("No production build found; run `npm run build` first")
    node = shutil.which("node")
    next_bin = FRONTEND / "node_modules" / "next" / "dist" / "bin" / "next"
    if not node or not next_bin.exists():
        raise SystemExit("Node or the Next CLI is unavailable")
    return subprocess.Popen(
        [node, str(next_bin), "start", "-p", str(port)],
        cwd=FRONTEND,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        text=True,
    )


def stop_server(process: subprocess.Popen[str] | None) -> None:
    if process is None or process.poll() is not None:
        return
    if os.name == "nt":
        subprocess.run(
            ["taskkill", "/PID", str(process.pid), "/T", "/F"],
            capture_output=True,
            check=False,
        )
    else:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()


def visible_text(dom: str) -> str:
    text = re.sub(r"(?is)<(script|style|noscript)\b.*?</\1>", " ", dom)
    text = re.sub(r"(?is)<!--.*?-->", " ", text)
    text = re.sub(r"(?is)<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def rendered_text(chrome: str, url: str) -> str:
    with tempfile.TemporaryDirectory(prefix="trustdti-public-text-") as profile:
        command = [
            chrome,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            f"--user-data-dir={profile}",
            "--virtual-time-budget=12000",
            "--dump-dom",
            url,
        ]
        result = subprocess.run(
            command,
            capture_output=True,
            encoding="utf-8",
            errors="replace",
            timeout=60,
            check=False,
        )
        if result.returncode != 0:
            raise SystemExit(
                f"Headless Chrome failed for {url}: {result.stderr.strip()}"
            )
        return visible_text(result.stdout)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--base",
        default=os.environ.get("PUBLIC_TEXT_BASE_URL"),
        help="Use an already-running app instead of starting Next",
    )
    parser.add_argument("--port", type=int, default=3210)
    parser.add_argument(
        "--api",
        default=os.environ.get("PUBLIC_TEXT_API_URL", DEFAULT_API),
        help="Backend health URL required by the client-rendered routes",
    )
    args = parser.parse_args()

    wait_for(args.api, timeout=5.0)
    chrome = find_chrome()
    base = (args.base or f"http://127.0.0.1:{args.port}").rstrip("/")
    server = None
    failures: list[str] = []

    try:
        if not args.base:
            server = start_server(args.port)
            wait_for(base, timeout=45.0)

        for route in ROUTES:
            text = rendered_text(chrome, f"{base}{route}")
            if not text:
                failures.append(f"{route}: rendered no visible text")
                continue
            for pattern, label in BANNED:
                match = pattern.search(text)
                if not match:
                    continue
                start = max(0, match.start() - 70)
                end = min(len(text), match.end() + 70)
                failures.append(
                    f"{route}: {label} {match.group(0)!r} in "
                    f"...{text[start:end]}..."
                )

        status = get_status(f"{base}/design")
        if status != 404:
            failures.append(f"/design: expected 404, got {status}")
    finally:
        stop_server(server)

    if failures:
        print("Public-text leakage check failed:", file=sys.stderr)
        for failure in failures:
            print(f"  - {failure}", file=sys.stderr)
        return 1

    print(f"Public-text leakage check passed for {len(ROUTES)} routes.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
