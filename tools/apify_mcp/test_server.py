"""Offline self-check for server.py with a fake Apify client (no token, no credits).
Run: .venv\\Scripts\\python.exe test_server.py"""
import asyncio
import json
import os
import tempfile
from pathlib import Path
from types import SimpleNamespace

import server

DATA = {  # title -> (status, items); "boom" raises like a network error
    "Werkstudent Data Analyst": ("SUCCEEDED", [{"id": "1", "title": "A"}, {"id": "2", "title": "B"}]),
    "Werkstudent Controlling": ("TIMED-OUT", [{"id": "2", "title": "B"}, {"link": "https://x/jobs/view/9?trk=a", "title": "C"}]),
    "Werkstudent Treasury": ("FAILED", []),
    "boom": None,
}


CREDIT: dict[str, float] = {}  # token -> USD left (default 5.0)
REFUSE: set[str] = set()  # tokens whose runs fail like a used-up account
CALLS: list[str] = []  # token used for each run


class QuotaError(Exception):
    status_code = 402


class FakeClient:
    def __init__(self, token: str) -> None:
        self.runs: dict[str, str] = {}
        self.token = token

    def user(self):
        async def limits(**_):
            left = CREDIT.get(self.token, 5.0)
            return SimpleNamespace(limits=SimpleNamespace(max_monthly_usage_usd=5.0),
                                   current=SimpleNamespace(monthly_usage_usd=5.0 - left))
        return SimpleNamespace(limits=limits)

    def actor(self, actor_id: str):
        async def call(*, run_input, **_):
            CALLS.append(self.token)
            if self.token in REFUSE:
                raise QuotaError("Monthly usage hard limit exceeded")
            title = next(t for t in DATA if f"keywords={t.replace(' ', '+')}&" in run_input["urls"][0])
            if DATA[title] is None:
                raise ConnectionError("network down")
            status, _items = DATA[title]
            self.runs[title] = title
            return SimpleNamespace(id=f"run-{title}", status=SimpleNamespace(value=status), default_dataset_id=title)
        return SimpleNamespace(call=call)

    def dataset(self, dataset_id: str):
        async def iterate_items(**_):
            for item in DATA[dataset_id][1]:
                yield dict(item)
        return SimpleNamespace(iterate_items=iterate_items)


class FakeCtx:
    async def report_progress(self, *args, **kwargs) -> None:
        pass


async def main() -> None:
    server.ApifyClientAsync = FakeClient
    with tempfile.TemporaryDirectory() as tmp:
        server.IMPORT_DIR = Path(tmp)
        server.ENV_FILE = Path(tmp) / ".env"  # never the real token file
        os.environ.pop("APIFY_API_TOKEN", None)
        os.environ.pop("APIFY_API_TOKEN_2", None)
        assert "APIFY_API_TOKEN" in await server.auto_scrape_linkedin(FakeCtx(), job_titles=["x"])

        # .env fills variables the client did not pass; the environment wins; same token once
        server.ENV_FILE.write_text("# c\nAPIFY_API_TOKEN=file1\nAPIFY_API_TOKEN_2 = \"file2\"\n", encoding="utf-8")
        assert server.load_tokens() == ["file1", "file2"]
        os.environ["APIFY_API_TOKEN"] = "file2"
        assert server.load_tokens() == ["file2"]
        server.ENV_FILE.unlink()

        os.environ["APIFY_API_TOKEN"] = "fake"
        assert "rỗng" in await server.auto_scrape_linkedin(FakeCtx(), job_titles=["  "])
        assert "tối đa" in await server.auto_scrape_linkedin(FakeCtx(), job_titles=[f"t{i}" for i in range(11)])

        # LinkedIn location: profile/config.json, else the whole country
        server.CONFIG_FILE = Path(tmp) / "config.json"
        assert server.default_location() == "Germany"
        server.CONFIG_FILE.write_text('{"linkedin_location": "Berlin, Germany"}', encoding="utf-8")
        assert server.default_location() == "Berlin, Germany"

        # no titles -> saved default list; missing or malformed file -> clear error
        server.TITLES_FILE = Path(tmp) / "search_titles.json"
        assert "không đọc được" in await server.auto_scrape_linkedin(FakeCtx())
        server.TITLES_FILE.write_text('{"a": 1}', encoding="utf-8")
        assert "mảng JSON" in await server.auto_scrape_linkedin(FakeCtx())
        server.TITLES_FILE.write_text(json.dumps(["Werkstudent Data Analyst"]), encoding="utf-8")
        default_out = await server.auto_scrape_linkedin(FakeCtx(), run_import=False)
        assert "danh sách mặc định" in default_out and "Werkstudent Data Analyst: 2 tin" in default_out
        for f in Path(tmp).glob("dataset_*.json"):
            f.unlink()

        out = await server.auto_scrape_linkedin(FakeCtx(), job_titles=list(DATA), run_import=False)
        print(out)
        assert out.startswith("Đã cào thành công 3 công việc và lưu tại ")
        assert "Werkstudent Treasury: RuntimeError" in out and "boom: ConnectionError" in out
        saved = json.loads(next(Path(tmp).glob("dataset_linkedin-jobs-scraper_*.json")).read_text(encoding="utf-8"))
        assert [j["title"] for j in saved] == ["A", "B", "C"]  # id 2 de-duplicated across titles
        assert saved[2]["searchTitle"] == "Werkstudent Controlling"  # partial TIMED-OUT items kept

        # two accounts: low credit on account 1 -> account 2; a quota refusal mid-run also switches
        os.environ["APIFY_API_TOKEN_2"] = "second"
        CREDIT["fake"] = 0.2
        CALLS.clear()
        out = await server.auto_scrape_linkedin(FakeCtx(), job_titles=["Werkstudent Data Analyst"], run_import=False)
        assert CALLS == ["second"] and "tài khoản 2 (còn $5.00)" in out and "fake" not in out, out
        CREDIT.clear()
        REFUSE.add("fake")
        CALLS.clear()
        out = await server.auto_scrape_linkedin(FakeCtx(), job_titles=["Werkstudent Data Analyst", "Werkstudent Controlling"], run_import=False)
        assert CALLS == ["fake", "second", "second"] and "tài khoản 1 (còn $5.00) → tài khoản 2" in out, out
        CREDIT.update(fake=0.0, second=0.1)  # both used up: nothing runs, clear message
        CALLS.clear()
        out = await server.auto_scrape_linkedin(FakeCtx(), job_titles=["Werkstudent Data Analyst"], run_import=False)
        assert CALLS == [] and "Hết credit ở cả 2 tài khoản" in out, out
        REFUSE.clear()
        CREDIT.clear()
        del os.environ["APIFY_API_TOKEN_2"]

    # tracker tools on a temp copy: only the target row changes, CRLF and other rows kept byte for byte
    with tempfile.TemporaryDirectory() as tmp:
        from datetime import date
        server.TRACKER_FILE = Path(tmp) / "tracker.csv"
        head = "id,date_added,company,role,location,source,url,score,verdict,status,applied_on,follow_up,notes\r\n"
        a = "muster_werkstudent-bi,2026-11-01,Muster,BI,Hamburg,LinkedIn,https://x/1,4.2,APPLY,new,,,note a\r\n"
        b = "beispiel_werkstudent-controlling,2026-11-02,Beispiel,Ctrl,Hamburg,LinkedIn,https://x/2,4.0,APPLY,ready,,,\r\n"
        server.TRACKER_FILE.write_bytes((head + a + b).encode("utf-8"))
        assert [r["id"] for r in server.get_tracker()["rows"]] == ["muster_werkstudent-bi", "beispiel_werkstudent-controlling"]
        row = server.set_status_in_file("beispiel_werkstudent-controlling", "applied", date(2026, 11, 11))
        assert (row["status"], row["applied_on"], row["follow_up"]) == ("applied", "2026-11-11", "2026-11-21")
        assert server.TRACKER_FILE.read_bytes().decode() == head + a + b.replace("ready,,,", "applied,2026-11-11,2026-11-21,")
        server.set_status_in_file("muster_werkstudent-bi", "skipped", date(2026, 11, 11))
        assert ",skipped,,,note a\r\n" in server.TRACKER_FILE.read_text(encoding="utf-8", newline="")
        for bad in [("muster", "skipped"), ("muster_werkstudent-bi,x", "skipped"), ("muster_werkstudent-bi", "deleted"), ("nope_x", "skipped")]:
            try:
                server.set_status_in_file(*bad, date(2026, 11, 11))
                raise AssertionError(f"accepted {bad}")
            except ValueError:
                pass

        # application tools with a fake claude (python script): no cost, no real /apply
        import subprocess, sys, time
        fake = Path(tmp) / "fake_claude.py"
        fake.write_text("import json,sys,time\ntime.sleep(0.6)\nprint(json.dumps({'result': 'ARGS ' + ' '.join(sys.argv[1:]) + ' STDIN ' + sys.stdin.read(),"
                        " 'is_error': False, 'total_cost_usd': 0.123, 'session_id': 's1', 'permission_denials': []}))\n", encoding="utf-8")
        real_popen = subprocess.Popen
        server.subprocess.Popen = lambda argv, **kw: real_popen([sys.executable, str(fake), *argv[1:]], **kw)
        server.claude_exe = lambda: "claude.exe"
        server.APPS_DIR, server.RUNS_DIR = Path(tmp) / "applications", Path(tmp) / ".runs"
        assert server.apply_status() == {"state": "none"}
        for bad in ["muster", "nope_x"]:
            try:
                server.start_apply(bad)
                raise AssertionError(bad)
            except ValueError:
                pass
        (server.APPS_DIR / "beispiel_werkstudent-controlling").mkdir(parents=True)
        assert not server.has_application("beispiel_werkstudent-controlling")  # folder without PDF
        try:
            server.start_apply("beispiel_werkstudent-controlling")  # never overwrite an existing folder
            raise AssertionError("overwrote")
        except ValueError:
            pass
        assert server.start_apply("muster_werkstudent-bi")["state"] == "running"
        try:
            server.start_apply("muster_werkstudent-bi")
            raise AssertionError("two runs at once")
        except ValueError:
            pass
        while server.apply_status()["state"] == "running":
            time.sleep(0.2)
        st = server.apply_status()
        assert st["state"] == "done" and st["result"].startswith("ARGS -p /apply muster_werkstudent-bi") and st["cost"] == 0.12, st
        for bad in [("muster_werkstudent-bi", " "), ("muster_werkstudent-bi", "x" * 2001), ("beispiel_werkstudent-controlling", "hi")]:
            try:
                server.answer_apply(*bad)
                raise AssertionError(bad)
            except ValueError:
                pass
        ans = 'SAP: chưa dùng & "x" | y'  # shell metacharacters must arrive as plain text
        server.answer_apply("muster_werkstudent-bi", ans)
        while server.apply_status()["state"] == "running":
            time.sleep(0.2)
        st = server.apply_status()
        assert "--resume s1 --model sonnet --allowedTools" in st["result"] and st["result"].endswith("STDIN " + ans), st
        server._run.clear()  # as after a server restart: newest saved run is read back
        assert server.apply_status()["kind"] == "answer"
        (server.APPS_DIR / "beispiel_werkstudent-controlling" / "cv.pdf").write_bytes(b"%PDF")
        assert [r["app"] for r in server.get_tracker()["rows"]] == [False, True]
        try:
            server.open_application("muster_werkstudent-bi")
            raise AssertionError("opened missing folder")
        except ValueError:
            pass
        server.subprocess.Popen = real_popen

    assert "f_TPR=r604800" in server.search_url("a b", "Hamburg, Germany", 7)
    assert "f_TPR" not in server.search_url("a", "Hamburg", 0)
    print("\nOK: all checks passed")


asyncio.run(main())
