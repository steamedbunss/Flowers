"""Run the checks and print one line for each.

    python checks/run_checks.py          the quick ones: no window, 2 to 3 minutes
    python checks/run_checks.py --full   every check_*.py (opens windows; slow; before a release)

A check passes when it exits with 0 and its last line does not report a
failure (a few older checks print SOME FAILED without setting the exit code).
A failing check's last lines are shown under it.
"""
import argparse
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
QUICK = ["check_page_fresh", "check_sim", "check_story", "check_conditions", "check_clock", "check_lifecycle", "check_growth", "check_jar", "check_apart", "check_loading", "check_info", "check_dock"]
TIMEOUT = 15 * 60  # seconds, for one check


def run(name):
    started = time.perf_counter()
    try:
        done = subprocess.run([sys.executable, os.path.join(HERE, name + ".py")], cwd=ROOT, capture_output=True,
                              text=True, encoding="utf-8", errors="replace", timeout=TIMEOUT)
        lines = [line for line in (done.stdout + done.stderr).splitlines() if line.strip()]
        last = next((line for line in reversed(done.stdout.splitlines()) if line.strip()), "")
        passed = done.returncode == 0 and "FAIL" not in last
    except subprocess.TimeoutExpired:
        lines, passed = [f"stopped after {TIMEOUT} s"], False
    seconds = time.perf_counter() - started
    print(f"{'PASS' if passed else 'FAIL'}  {name:22s} {seconds:6.1f} s", flush=True)
    if not passed:
        for line in lines[-8:]:
            print("      " + line)
    return passed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--full", action="store_true", help="run every check_*.py, not only the quick ones")
    args = parser.parse_args()
    names = QUICK
    if args.full:
        names = QUICK + sorted(name[:-3] for name in os.listdir(HERE)
                               if name.startswith("check_") and name.endswith(".py") and name[:-3] not in QUICK)
    results = [run(name) for name in names]
    failed = results.count(False)
    print("ALL PASS" if not failed else f"{failed} FAILED")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
