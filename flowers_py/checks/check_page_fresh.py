"""Check that Flower Garden.html was rebuilt after the last change.

    python checks/check_page_fresh.py

Builds the page in memory (build_web.py page_text) and compares it byte for
byte with the Flower Garden.html on disk, ignoring line endings (git may turn
the page's LF into CRLF on Windows). A build depends only on the sources
(no time stamp), so any other difference means the page is out of date: run
python build_web.py. The first differing line is shown to say where.
"""
import contextlib
import io
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import build_web  # noqa: E402


def main():
    with contextlib.redirect_stdout(io.StringIO()):
        fresh = build_web.page_text()
    try:
        with open(build_web.OUT, encoding="utf-8", newline="") as f:
            disk = f.read().replace("\r\n", "\n")  # git may check it out with Windows line endings

    except OSError as error:
        print(f"FAIL {build_web.OUT} could not be read ({error}): run python build_web.py")
        return 1
    if disk == fresh:
        print(f"PASS {os.path.basename(build_web.OUT)} matches the sources")
        print("ALL PASS")
        return 0
    a, b = disk.split("\n"), fresh.split("\n")
    line = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
    shown = lambda lines: (lines[line][:100] if line < len(lines) else "(end of page)")
    print(f"FAIL {os.path.basename(build_web.OUT)} is out of date: run python build_web.py")
    print(f"     first difference at line {line + 1}")
    print(f"     on disk: {shown(a)}")
    print(f"     built:   {shown(b)}")
    print("SOME FAILED")
    return 1


if __name__ == "__main__":
    sys.exit(main())
