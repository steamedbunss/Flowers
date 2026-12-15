"""Flower Garden launcher with live reload (the "Flower Garden" shortcut runs this).

    pythonw run.py

Runs the app (main.py --live) and keeps it up to date while the code changes:
- flower-shape code (geometry/) saved: the app rebuilds the same bouquet itself
- any other app code saved: the app closes and this starts it again, at the
  same place, with the same flower, seed and mode
- the app stops on an error: a window shows the error, and the app starts
  again by itself as soon as a changed file is saved
Closing the app window ends everything. Each launch starts fresh (lily, a new
random bouquet), like opening Flowers.html.
"""
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(tempfile.gettempdir(), "flower_garden_state.json")
LOG = os.path.join(tempfile.gettempdir(), "flower_garden_log.txt")
RESTART = 3


def run_app():
    """Run the app once; returns its exit code."""
    with open(LOG, "w", encoding="utf-8") as log:
        process = subprocess.Popen(
            [sys.executable, os.path.join(ROOT, "main.py"), "--live", "--state", STATE],
            cwd=ROOT, stdout=log, stderr=log,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        return process.wait()


def read_log():
    try:
        with open(LOG, encoding="utf-8", errors="replace") as f:
            text = f.read().strip()
    except OSError:
        text = ""
    return text[-6000:] or "(no error message)"


def wait_for_fix(code):
    """Show the error until a source file changes (True) or the window is closed (False)."""
    from qtpy.QtCore import Qt
    from qtpy.QtGui import QFont
    from qtpy.QtWidgets import QApplication, QLabel, QPlainTextEdit, QVBoxLayout, QWidget

    sys.path.insert(0, ROOT)
    from ui.live_reload import SourceWatcher

    app = QApplication.instance() or QApplication(sys.argv)
    window = QWidget()
    window.setWindowTitle("Flower Garden: stopped on an error")
    window.resize(760, 420)
    window.setStyleSheet("QWidget { background: #111; color: white; font-size: 13px; }"
                         "QPlainTextEdit { background: #000; border: 1px solid #333; border-radius: 8px; }")
    layout = QVBoxLayout(window)
    note = QLabel(f"The app stopped (exit code {code}). Fix the code and save: "
                  "it starts again by itself. Close this window to quit.")
    note.setWordWrap(True)
    note.setStyleSheet("color: #f3b4c3;")
    text = QPlainTextEdit(read_log())
    text.setReadOnly(True)
    text.setFont(QFont("Consolas", 10))
    text.moveCursor(text.textCursor().MoveOperation.End)
    layout.addWidget(note)
    layout.addWidget(text)

    fixed = []
    watcher = SourceWatcher(window)
    for signal in (watcher.geometry_changed, watcher.code_changed):
        signal.connect(lambda paths: (fixed.append(True), window.close()))
    window.setAttribute(Qt.WA_DeleteOnClose, False)
    window.show()
    app.exec()
    return bool(fixed)


def main():
    try:
        os.remove(STATE)  # a fresh start; the state only carries across restarts
    except OSError:
        pass
    while True:
        code = run_app()
        if code == RESTART:
            continue
        if code == 0 or not wait_for_fix(code):
            return 0


if __name__ == "__main__":
    sys.exit(main())
