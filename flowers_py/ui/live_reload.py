"""Live reload: notice when the app's code is saved.

Polls the modification times of the app's .py files (main.py, catalog.py,
geometry/, render/, ui/) twice a second. Edits are reported once the files
stop changing (editors often write a file in more than one step):

    geometry_changed  only flower-shape code changed: the window can rebuild
                      the bouquet with a fresh worker, no restart needed
    code_changed      anything else: the app has to restart
"""
import os

from qtpy.QtCore import QObject, QTimer, Signal

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WATCHED = ("main.py", "catalog.py", "worker_jobs.py", "geometry", "render", "ui")


def source_files(root=ROOT):
    for name in WATCHED:
        path = os.path.join(root, name)
        if os.path.isfile(path):
            yield path
        elif os.path.isdir(path):
            for folder, dirs, files in os.walk(path):
                dirs[:] = [d for d in dirs if not d.startswith((".", "__"))]
                for f in files:
                    if f.endswith(".py"):
                        yield os.path.join(folder, f)


def snapshot(root=ROOT):
    stamps = {}
    for path in source_files(root):
        try:
            stamps[path] = os.stat(path).st_mtime_ns
        except OSError:  # deleted between listing and reading
            pass
    return stamps


def is_geometry(path, root=ROOT):
    return os.path.relpath(path, root).split(os.sep)[0] == "geometry"


class SourceWatcher(QObject):
    geometry_changed = Signal(list)
    code_changed = Signal(list)

    def __init__(self, parent=None, root=ROOT, interval_ms=500):
        super().__init__(parent)
        self.root = root
        self.stamps = snapshot(root)
        self.pending = set()
        self.timer = QTimer(self)
        self.timer.timeout.connect(self.poll)
        self.timer.start(interval_ms)

    def poll(self):
        now = snapshot(self.root)
        changed = {p for p in now.keys() | self.stamps.keys() if now.get(p) != self.stamps.get(p)}
        self.stamps = now
        if changed:  # still being written: wait for a quiet poll
            self.pending |= changed
            return
        if not self.pending:
            return
        paths, self.pending = sorted(self.pending), set()
        if all(is_geometry(p, self.root) for p in paths):
            self.geometry_changed.emit(paths)
        else:
            self.code_changed.emit(paths)
