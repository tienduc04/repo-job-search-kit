"""MCP server: scrape LinkedIn jobs through Apify and hand the result to /import.

Tool `auto_scrape_linkedin(job_titles)`: runs the Apify actor once per job title, merges and
de-duplicates the datasets, saves ONE JSON file in <project>/import/ (same naming as a manual
Apify export, so tools/import_apify.mjs picks it up), then runs that import script so the
filtered postings land in inbox.md.

Configuration (tools/apify_mcp/.env, KEY=VALUE, git-ignored; environment variables win; never hard-code the token):
  APIFY_API_TOKEN  needed for LinkedIn scraping only. Apify Console -> Settings -> API & Integrations -> Personal API token.
  APIFY_API_TOKEN_2 optional, a second Apify account: used when the first one's monthly credit runs out.
  APIFY_ACTOR_ID   optional, default "curious_coder/linkedin-jobs-scraper".

Run (stdio):  .venv\\Scripts\\python.exe server.py
"""
from __future__ import annotations

import json
import logging
import os
import re
import shutil
import subprocess
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import urlencode, urlsplit

from apify_client import ApifyClientAsync
from mcp.server.fastmcp import Context, FastMCP
from mcp.types import ToolAnnotations

PROJECT_ROOT = Path(__file__).resolve().parents[2]  # tools/apify_mcp/server.py -> project folder
IMPORT_DIR = PROJECT_ROOT / "import"
TITLES_FILE = PROJECT_ROOT / "profile" / "search_titles.json"  # default search list, written by /setup
CONFIG_FILE = PROJECT_ROOT / "profile" / "config.json"  # personal settings, written by /setup
ACTOR_ID = os.environ.get("APIFY_ACTOR_ID", "curious_coder/linkedin-jobs-scraper")
RUN_TIMEOUT = timedelta(minutes=10)  # per title, on Apify's side
MAX_TITLES = 10  # guard against an accidental huge (and expensive) batch
MAX_JOBS_PER_TITLE = 200
MIN_CREDIT_USD = 0.5  # below this an account counts as used up (one title costs well under that)
TOKEN_VARS = ("APIFY_API_TOKEN", "APIFY_API_TOKEN_2")  # tried in this order
# Fallback for tokens the MCP client did not pass (Claude Desktop may keep a stale copy of the
# server's env). KEY=VALUE lines; git-ignored; never printed.
ENV_FILE = Path(__file__).resolve().parent / ".env"

# stdout carries the MCP protocol; logs must go to stderr.
logging.basicConfig(stream=sys.stderr, level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("linkedin-jobs")

mcp = FastMCP("linkedin-jobs")


def search_url(title: str, location: str, posted_within_days: int) -> str:
    """LinkedIn job search URL, the input format the actor was used with so far."""
    params = {"keywords": title, "location": location}
    if posted_within_days > 0:
        params["f_TPR"] = f"r{posted_within_days * 86400}"  # LinkedIn's "posted in the last N seconds"
    return "https://www.linkedin.com/jobs/search/?" + urlencode(params)


def job_key(item: dict[str, Any]) -> str:
    """Same posting found by two titles -> same key."""
    if item.get("id"):
        return str(item["id"])
    link = str(item.get("link") or item.get("jobUrl") or "")
    parts = urlsplit(link)
    return f"{parts.netloc}{parts.path}".rstrip("/") or json.dumps(item, sort_keys=True)[:200]


async def scrape_title(
    client: ApifyClientAsync, title: str, location: str, posted_within_days: int, limit: int
) -> list[dict[str, Any]]:
    """One actor run for one job title; returns its dataset items. Raises on API/run failure."""
    run = await client.actor(ACTOR_ID).call(
        run_input={
            "urls": [search_url(title, location, posted_within_days)],
            "limitPerSource": limit,
            "scrapeCompany": False,  # company pages cost extra credit and time
        },
        max_items=limit,
        run_timeout=RUN_TIMEOUT,
        wait_duration=RUN_TIMEOUT + timedelta(minutes=2),
    )
    if run is None:
        raise TimeoutError(f"Apify chưa chạy xong sau {RUN_TIMEOUT + timedelta(minutes=2)}")
    status = str(getattr(run.status, "value", run.status))
    items = [item async for item in client.dataset(run.default_dataset_id).iterate_items(clean=True)]
    if status != "SUCCEEDED" and not items:
        raise RuntimeError(f"run {run.id} kết thúc với trạng thái {status}")
    if status != "SUCCEEDED":
        log.warning("run %s for %r ended %s; keeping %d partial items", run.id, title, status, len(items))
    return items


def read_env_file() -> dict[str, str]:
    """ENV_FILE as a dict; {} when missing or unreadable."""
    try:
        text = ENV_FILE.read_text(encoding="utf-8-sig")
    except OSError:
        return {}
    pairs = (line.split("=", 1) for line in text.splitlines() if "=" in line and not line.lstrip().startswith("#"))
    return {k.strip(): v.strip().strip('"').strip("'") for k, v in pairs}


def load_tokens() -> list[str]:
    """Tokens in TOKEN_VARS order: the environment first, ENV_FILE for any variable it lacks."""
    file_env = read_env_file()
    values = (os.environ.get(v, "").strip() or file_env.get(v, "") for v in TOKEN_VARS)
    return list(dict.fromkeys(t for t in values if t))


async def credit_left(client: Any) -> float | None:
    """Monthly credit left on this Apify account in USD; None if Apify does not say (then just try)."""
    try:
        lim = await client.user().limits()
        return float(lim.limits.max_monthly_usage_usd) - float(lim.current.monthly_usage_usd)
    except Exception:  # never block scraping on the free usage check
        log.warning("could not read account limits", exc_info=True)
        return None


def is_quota_error(exc: Exception) -> bool:
    """Apify refuses a run when the account hit its monthly usage limit."""
    return getattr(exc, "status_code", None) in (402, 403) or bool(
        re.search(r"usage|credit|quota|hard limit|insufficient", str(exc), re.I))


def load_default_titles() -> list[str]:
    """profile/search_titles.json: a JSON array of search strings."""
    data = json.loads(TITLES_FILE.read_text(encoding="utf-8"))
    if not isinstance(data, list) or not all(isinstance(t, str) for t in data):
        raise ValueError("phải là một mảng JSON các chuỗi")
    return data


def default_location() -> str:
    """linkedin_location from profile/config.json, e.g. "Berlin, Germany"; the whole country if unset."""
    try:
        data = json.loads(CONFIG_FILE.read_text(encoding="utf-8-sig"))
        return str(data.get("linkedin_location") or "").strip() or "Germany"
    except (OSError, ValueError, AttributeError):
        return "Germany"


def run_import_script(path: Path) -> str:
    """tools/import_apify.mjs: filter by title/location, de-dupe against tracker, append to inbox.md."""
    try:
        result = subprocess.run(
            ["node", "tools/import_apify.mjs", str(path)],
            cwd=PROJECT_ROOT, capture_output=True, text=True, encoding="utf-8", timeout=120,
        )
    except (OSError, subprocess.TimeoutExpired) as exc:
        return f"Không chạy được tools/import_apify.mjs ({exc}). Hãy chạy /import."
    return (result.stdout or result.stderr).strip()


@mcp.tool()
async def auto_scrape_linkedin(
    ctx: Context,
    job_titles: list[str] | None = None,
    location: str | None = None,
    max_jobs_per_title: int = 30,
    posted_within_days: int = 2,
    run_import: bool = True,
) -> str:
    """Scrape LinkedIn job postings via Apify for each job title, merge them into one JSON file in
    import/, and (by default) run the /import filter so new matching postings are added to inbox.md.

    Args:
        job_titles: leave empty to use the saved list (profile/search_titles.json).
            Only pass titles when the user names specific ones, e.g. ["Werkstudent Treasury"]. Max 10.
        location: LinkedIn location text; leave empty for linkedin_location in profile/config.json.
        max_jobs_per_title: cap per title (1-200); also caps Apify cost.
        posted_within_days: only postings from the last N days (0 = any time).
        run_import: run tools/import_apify.mjs on the saved file.

    Do not Read the saved JSON file (it is very large); use the import summary in the result.
    """
    tokens = load_tokens()
    if not tokens:
        return "Lỗi: chưa có token Apify (APIFY_API_TOKEN) trong tools/apify_mcp/.env."
    location = (location or "").strip() or default_location()
    source = "danh sách bạn đưa"
    if not job_titles:
        try:
            job_titles = load_default_titles()
        except (OSError, ValueError) as exc:
            return f"Lỗi: không đọc được {TITLES_FILE} ({exc})."
        source = f"danh sách mặc định ({TITLES_FILE.name})"
    titles = list(dict.fromkeys(t.strip() for t in job_titles if t and t.strip()))
    if not titles:
        return "Lỗi: job_titles đang rỗng."
    if len(titles) > MAX_TITLES:
        return f"Lỗi: tối đa {MAX_TITLES} chức danh mỗi lần (nhận {len(titles)})."
    limit = max(1, min(max_jobs_per_title, MAX_JOBS_PER_TITLE))

    clients = [ApifyClientAsync(t) for t in tokens]  # accounts are named 1, 2 in messages, never by token
    account, checked = 0, -1  # account in use; last account whose credit was read this title
    accounts_used: list[str] = []
    merged: list[dict[str, Any]] = []
    seen: set[str] = set()
    per_title: list[str] = []
    failures: list[str] = []

    for i, title in enumerate(titles):
        await ctx.report_progress(i, len(titles), f"Đang cào: {title}")
        items = None
        while items is None and account < len(clients):
            left = await credit_left(clients[account])
            if left is not None and left < MIN_CREDIT_USD:
                log.info("account %d has $%.2f left, switching", account + 1, left)
                account += 1
                continue
            if checked != account:
                accounts_used.append(f"tài khoản {account + 1} (còn {'?' if left is None else f'${left:.2f}'})")
                checked = account
            try:
                items = await scrape_title(clients[account], title, location, posted_within_days, limit)
            except Exception as exc:  # one failed title (timeout, network) must not lose the others
                if is_quota_error(exc) and account + 1 < len(clients):
                    log.warning("account %d refused (%s), switching", account + 1, exc)
                    account += 1
                    continue
                log.exception("scrape failed for %r", title)
                failures.append(f"{title}: {type(exc).__name__}: {exc}")
                break
        if account >= len(clients):
            failures.append(f"Hết credit ở cả {len(clients)} tài khoản Apify; bỏ qua: " + ", ".join(titles[i:]))
            break
        if items is None:
            continue
        new = 0
        for item in items:
            key = job_key(item)
            if key in seen:
                continue
            seen.add(key)
            item["searchTitle"] = title
            merged.append(item)
            new += 1
        per_title.append(f"{title}: {len(items)} tin ({new} mới sau khi bỏ trùng)")
    await ctx.report_progress(len(titles), len(titles), "Xong")

    failed = ("\nLỗi:\n- " + "\n- ".join(failures)) if failures else ""
    if accounts_used:
        failed += "\nApify: " + " → ".join(accounts_used)
    if not merged:
        return f"Không cào được công việc nào cho {len(titles)} chức danh.{failed}"

    IMPORT_DIR.mkdir(exist_ok=True)
    path = IMPORT_DIR / f"dataset_linkedin-jobs-scraper_{datetime.now():%Y-%m-%d_%H-%M-%S}.json"
    path.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")

    summary = (f"Đã cào thành công {len(merged)} công việc và lưu tại {path}\n"
               f"Chức danh: {source}\n- " + "\n- ".join(per_title) + failed)
    if run_import:
        return f"{summary}\n\nKết quả lọc (tools/import_apify.mjs):\n{run_import_script(path)}\n\nBước tiếp theo: /inbox."
    return f"{summary}\n\nBước tiếp theo: /import (không Read trực tiếp file JSON này)."


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
async def apify_accounts() -> str:
    """Free check: how many Apify tokens this server loaded and the monthly credit left on each.
    Never prints the tokens. Use it before scraping or when asked how much Apify credit is left."""
    tokens = load_tokens()
    if not tokens:
        return "Chưa có token Apify nào (APIFY_API_TOKEN): LinkedIn bị bỏ qua, nguồn miễn phí vẫn chạy."
    lines = []
    for i, t in enumerate(tokens, 1):
        left = await credit_left(ApifyClientAsync(t))
        state = "không đọc được (token sai?)" if left is None else (
            f"còn ${left:.2f}" + (" → sẽ bỏ qua" if left < MIN_CREDIT_USD else " → dùng được"))
        lines.append(f"Tài khoản {i}: {state}")
    return f"Server đã nạp {len(tokens)} token Apify.\n" + "\n".join(lines)


# ---- Tracker tools: called by the "Job Tracker" Artifact page's buttons (host:linkedin-jobs). ----
TRACKER_FILE = PROJECT_ROOT / "tracker.csv"
STATUSES = ("new", "ready", "applied", "interview", "rejected", "offer", "skipped")
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]*_[a-z0-9-]+$")  # CLAUDE.md id rule: <cong-ty>_<vi-tri>
FOLLOW_UP_DAYS = 10  # same as /tracker <id> applied


def tracker_rows() -> list[dict[str, str]]:
    lines = [l for l in TRACKER_FILE.read_text(encoding="utf-8").splitlines() if l.strip()]
    header = lines[0].split(",")
    # Cells never contain commas (CLAUDE.md rule), so a plain split is a full parser here.
    return [dict(zip(header, (c.strip() for c in l.split(",")))) for l in lines[1:]]


APPS_DIR = PROJECT_ROOT / "applications"


def has_application(job_id: str) -> bool:
    folder = APPS_DIR / job_id
    return ID_RE.match(job_id) is not None and folder.is_dir() and any(folder.glob("*.pdf"))


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def get_tracker() -> dict[str, Any]:
    """All rows of tracker.csv (for the tracker page); `app` = applications/<id>/ has a PDF."""
    rows = [dict(r, app=has_application(r["id"])) for r in tracker_rows() if r.get("id")]
    return {"rows": rows, "generated": f"{datetime.now():%d/%m/%Y %H:%M}"}


def set_status_in_file(job_id: str, status: str, today: date) -> dict[str, str]:
    """Change one row's status in place; every other byte of tracker.csv stays as it was."""
    if not ID_RE.match(job_id):
        raise ValueError(f"id không hợp lệ: {job_id!r}")
    if status not in STATUSES:
        raise ValueError(f"status phải là một trong: {', '.join(STATUSES)}")
    with TRACKER_FILE.open(encoding="utf-8", newline="") as f:
        lines = f.read().splitlines(keepends=True)
    header = lines[0].rstrip("\r\n").split(",")
    hits = [i for i, l in enumerate(lines[1:], 1) if l.startswith(job_id + ",")]
    if len(hits) != 1:
        raise ValueError(f"tìm thấy {len(hits)} dòng có id {job_id} (cần đúng 1)")
    i = hits[0]
    body = lines[i].rstrip("\r\n")
    cells = body.split(",")
    if len(cells) != len(header):
        raise ValueError(f"dòng {job_id} có {len(cells)} cột, header có {len(header)}; sửa tay tracker.csv")
    row = dict(zip(header, cells))
    row["status"] = status
    if status == "applied":
        row["applied_on"] = today.isoformat()
        row["follow_up"] = (today + timedelta(days=FOLLOW_UP_DAYS)).isoformat()
    lines[i] = ",".join(row[k] for k in header) + lines[i][len(body):]
    tmp = TRACKER_FILE.with_suffix(".csv.tmp")
    with tmp.open("w", encoding="utf-8", newline="") as f:
        f.write("".join(lines))
    os.replace(tmp, TRACKER_FILE)  # atomic: a crash never leaves a half-written tracker
    return row


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=False, destructiveHint=False))
def set_tracker_status(job_id: str, status: str) -> dict[str, Any]:
    """Set one tracker.csv row's status (applied also sets applied_on = today, follow_up = +10 days)."""
    log.info("set_tracker_status %s -> %s", job_id, status)  # the app's log shows only "CallToolRequest"
    try:
        row = set_status_in_file(job_id, status, date.today())
    except (OSError, ValueError) as exc:
        log.warning("set_tracker_status failed: %s", exc)
        raise
    try:  # keep tracker.html in step; not needed for the page itself, which reads get_tracker
        subprocess.run(["node", "tools/tracker_html.mjs"], cwd=PROJECT_ROOT, capture_output=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired):
        log.warning("tracker_html.mjs failed after status change")
    return {"row": row}


# ---- Application tools: "Mở hồ sơ" and "Soạn hồ sơ" (runs /apply in a background `claude -p`). ----
RUNS_DIR = PROJECT_ROOT / ".runs"  # claude -p JSON output per run (gitignored)
# Allowed tools for the answer turn: a resumed turn does not inherit /apply's allowed-tools or model.
ANSWER_TOOLS = ("Read,Grep,Glob,Edit(./applications/**),Edit(./tracker.csv),Edit(./profile/**),"
                "Bash(node tools/check_cv.mjs *),PowerShell(node tools/check_cv.mjs *)")
MAX_ANSWER = 2000
# Without this the resumed turn tries ad-hoc `node -e` edits, gets them denied and spends extra turns.
ANSWER_HINT = ("Phiên này chỉ có Read/Grep/Glob, Edit trong applications/, profile/, tracker.csv và lệnh "
               "`node tools/check_cv.mjs <id>`. Sửa file bằng Edit, không viết script Bash/PowerShell khác. "
               "check_cv.mjs tự xếp các mục từ gần nhất đến xa nhất và in lại PDF.")
_run: dict[str, Any] = {}  # the one run this server started: id, kind, proc, out, started


def claude_exe() -> str:
    """The claude program: claude.exe behind the npm `claude.cmd` shim on Windows (no cmd.exe in between),
    or the native install itself. CLAUDE_EXE overrides."""
    if os.environ.get("CLAUDE_EXE"):
        return os.environ["CLAUDE_EXE"]
    shim = shutil.which("claude")
    if shim:
        if os.name != "nt" or shim.lower().endswith(".exe"):
            return shim
        exe = Path(shim).parent / "node_modules" / "@anthropic-ai" / "claude-code" / "bin" / "claude.exe"
        if exe.is_file():
            return str(exe)
    raise RuntimeError("không tìm thấy lệnh claude; cài Claude Code CLI hoặc đặt biến môi trường CLAUDE_EXE trong cấu hình MCP")


def check_job(job_id: str) -> dict[str, str]:
    if not ID_RE.match(job_id):
        raise ValueError(f"id không hợp lệ: {job_id!r}")
    row = next((r for r in tracker_rows() if r.get("id") == job_id), None)
    if row is None:
        raise ValueError(f"không có {job_id} trong tracker.csv")
    return row


def running() -> bool:
    return bool(_run) and _run["proc"].poll() is None


def launch(job_id: str, kind: str, args: list[str], stdin_text: str | None = None) -> dict[str, Any]:
    if running():
        raise ValueError(f"đang chạy cho {_run['id']}; chờ xong rồi bấm lại")
    RUNS_DIR.mkdir(exist_ok=True)
    out_path = RUNS_DIR / f"{kind}_{job_id}_{datetime.now():%Y%m%d-%H%M%S}.json"
    with out_path.open("w", encoding="utf-8") as out, (RUNS_DIR / "last.err").open("w", encoding="utf-8") as err:
        proc = subprocess.Popen(
            [claude_exe(), "-p", *args, "--output-format", "json"],
            cwd=PROJECT_ROOT, stdin=subprocess.PIPE, stdout=out, stderr=err, text=True, encoding="utf-8",
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    if stdin_text is not None:
        proc.stdin.write(stdin_text)
    proc.stdin.close()
    _run.clear()
    _run.update(id=job_id, kind=kind, proc=proc, out=out_path, started=datetime.now())
    log.info("started %s for %s (pid %s)", kind, job_id, proc.pid)
    return run_info()


def run_info() -> dict[str, Any]:
    """State of this server's run, or of the newest saved run after a server restart."""
    if _run:
        out, job_id, kind, started = _run["out"], _run["id"], _run["kind"], _run["started"]
        if running():
            return {"id": job_id, "kind": kind, "state": "running",
                    "started": f"{started:%H:%M}", "elapsed_s": int((datetime.now() - started).total_seconds())}
    else:
        saved = sorted(RUNS_DIR.glob("*_*.json"), key=lambda p: p.stat().st_mtime) if RUNS_DIR.is_dir() else []
        if not saved:
            return {"state": "none"}
        out = saved[-1]
        kind, rest = out.stem.split("_", 1)
        job_id = rest.rsplit("_", 1)[0]
        started = datetime.fromtimestamp(out.stat().st_mtime)
    info: dict[str, Any] = {"id": job_id, "kind": kind, "started": f"{started:%H:%M}", "app": has_application(job_id)}
    try:
        data = json.loads(out.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        err = (RUNS_DIR / "last.err").read_text(encoding="utf-8", errors="replace")[-800:] if (RUNS_DIR / "last.err").exists() else ""
        return dict(info, state="error", result=f"Không đọc được kết quả của claude -p (bị dừng giữa chừng?). {err}".strip())
    denied = sorted({d.get("tool_name", "?") for d in data.get("permission_denials") or []})
    return dict(info, state="error" if data.get("is_error") else "done", result=str(data.get("result") or ""),
                cost=round(float(data.get("total_cost_usd") or 0), 2), session=data.get("session_id"), denied=denied)


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def open_application(job_id: str) -> dict[str, Any]:
    """Open applications/<id>/ in the file manager."""
    if not has_application(job_id):
        raise ValueError(f"chưa có hồ sơ PDF cho {job_id}")
    if os.name == "nt":
        os.startfile(APPS_DIR / job_id)
    else:
        subprocess.run(["open" if sys.platform == "darwin" else "xdg-open", str(APPS_DIR / job_id)], check=True, timeout=20)
    return {"opened": str(APPS_DIR / job_id)}


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=False, destructiveHint=False))
def start_apply(job_id: str) -> dict[str, Any]:
    """Run /apply <id> in the background (Sonnet, ~3-5 min, ~$0.35). One run at a time. Poll apply_status."""
    check_job(job_id)
    if (APPS_DIR / job_id).exists():
        raise ValueError(f"applications/{job_id}/ đã có; muốn soạn lại thì xoá thư mục đó hoặc chạy /apply trong Claude Code")
    return launch(job_id, "apply", [f"/apply {job_id}"])


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=True))
def apply_status() -> dict[str, Any]:
    """State of the current or last /apply run: running | done | error | none, with /apply's final message."""
    return run_info()


@mcp.tool(annotations=ToolAnnotations(readOnlyHint=False, destructiveHint=False))
def answer_apply(job_id: str, answer: str) -> dict[str, Any]:
    """Send the user's answers to /apply's questions (resumes that /apply session in the background)."""
    check_job(job_id)
    answer = answer.strip()
    if not answer or len(answer) > MAX_ANSWER:
        raise ValueError(f"câu trả lời phải có 1-{MAX_ANSWER} ký tự")
    info = run_info()
    if info.get("id") != job_id or info.get("state") not in ("done", "error") or not info.get("session"):
        raise ValueError("không có phiên /apply đã xong cho tin này để trả lời")
    return launch(job_id, "answer", ["--resume", info["session"], "--model", "sonnet", "--allowedTools", ANSWER_TOOLS,
                                     "--append-system-prompt", ANSWER_HINT], stdin_text=answer)


if __name__ == "__main__":
    mcp.run()  # stdio transport
