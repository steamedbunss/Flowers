"""Flower Garden: start the app.

    python main.py                      the app
    python main.py --flower rose        start on another flower (--seed N for a fixed bouquet)
    python main.py --version            print the version (needs nothing installed)
    python main.py --live --state FILE  live reload (run.py starts it this way): rebuilds the
                                        bouquet when geometry/ changes, and exits with code 3
                                        so run.py restarts it when other code changes

When it cannot start (a missing package, a flower that does not exist, a window or
graphics failure) it says so in one line and writes the full traceback to error.log
next to this file. Errors after it starts go to error.log too.
"""
import argparse
import json
import os
import sys
import traceback

from version import __version__

RESTART = 3  # exit code: "the code changed, start me again"
FAILED = 1
LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "error.log")
PACKAGES = {"qtpy", "PySide6", "pyvista", "pyvistaqt", "vtk", "numpy", "shiboken6"}


def load_state(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save_state(path, state):
    try:
        with open(path + ".tmp", "w", encoding="utf-8") as f:
            json.dump(state, f)
        os.replace(path + ".tmp", path)
    except OSError:
        pass


def missing_package(error):
    """Which of our packages an ImportError is about (following its causes), or None if it is our own code."""
    while error is not None:
        name = (getattr(error, "name", None) or "").split(".")[0]
        name = "vtk" if name == "vtkmodules" else name
        if name in PACKAGES:
            return name
        words = str(error)
        if "Qt binding" in words:
            return "PySide6"
        if "vtkmodules" in words or "VTK version" in words:
            return "vtk"
        error = error.__cause__ or error.__context__
    return None


def log_error(error):
    """Append the traceback to error.log; returns where it went (or None if it could not be written)."""
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(f"--- Flower Garden {__version__}\n")
            f.write("".join(traceback.format_exception(error)))
        return LOG
    except OSError:
        return None


def fail(message, error=None, app=None):
    """Say what went wrong in one line (and in a box, if the window code is up); keep the traceback."""
    where = log_error(error) if error is not None else None
    if where:
        message += f"\nThe full error is in {where}"
    print(f"Flower Garden could not start: {message}", file=sys.stderr, flush=True)
    if app is not None:
        try:
            from qtpy.QtWidgets import QMessageBox
            QMessageBox.critical(None, "Flower Garden", message)
        except Exception:  # the box is a nicety; the message is already printed
            pass
    return FAILED


def log_uncaught(kind, error, trace):
    """After start-up: an error in a Qt callback is printed as before and kept in error.log."""
    sys.__excepthook__(kind, error, trace)
    where = log_error(error)
    if where:
        print(f"(also written to {where})", file=sys.stderr, flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", action="version", version=f"Flower Garden {__version__}")
    parser.add_argument("--flower")
    parser.add_argument("--seed", type=int)
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--state", help="file that keeps the flower, mode and window place across restarts")
    args = parser.parse_args()

    import catalog
    if args.flower and args.flower not in catalog.BY_TYPE:
        parser.error(f"there is no flower called {args.flower!r}. The flowers are: "
                     + ", ".join(sorted(catalog.BY_TYPE)))

    # Imports stay in here: the bouquet worker process re-imports this file,
    # and it needs none of the window code.
    try:
        from qtpy.QtCore import QTimer
        from qtpy.QtWidgets import QApplication

        from ui.window import START_FLOWER, FlowerWindow
    except ImportError as error:
        name = missing_package(error)
        if name:
            return fail(f"the package {name} is missing or broken. Install the packages with:\n"
                        "    pip install -r requirements.txt", error)
        return fail(f"part of the app did not load ({error}).", error)

    sys.excepthook = log_uncaught
    app = QApplication.instance() or QApplication(sys.argv)
    try:
        window = FlowerWindow()
    except Exception as error:  # most often OpenGL: no driver, or one too old for VTK
        return fail("the window could not open its 3D view. This is usually the graphics driver:\n"
                    "update it, or try another graphics card if the computer has two.", error, app)
    state = load_state(args.state) if (args.live and args.state) else {}
    window.restore({"time": "auto", "weather": "auto", **state})   # Auto at first: the days go by, the plant lives
    flower = args.flower or state.get("flower") or START_FLOWER
    seed = args.seed if args.seed is not None else state.get("seed")
    restart = []

    if args.live:
        from ui.live_reload import SourceWatcher
        window.show_errors = True
        watcher = SourceWatcher(window)
        def names(paths):
            return ", ".join(os.path.relpath(p, os.path.dirname(os.path.abspath(__file__))) for p in paths)

        def geometry_changed(paths):
            print(f"[live] flower code changed ({names(paths)}): rebuilding the same bouquet", flush=True)
            window.reload_geometry()
        watcher.geometry_changed.connect(geometry_changed)

        def code_changed(paths):
            print(f"[live] app code changed ({names(paths)}): restarting", flush=True)
            if args.state:
                save_state(args.state, window.state())
            restart.append(True)
            window.close()
        watcher.code_changed.connect(code_changed)
        if args.state:  # keep the state file current, in case the app stops on an error
            saver = QTimer(window)
            saver.timeout.connect(lambda: save_state(args.state, window.state()))
            saver.start(2000)

    window.show_box()  # first: it's quick, and the view fits it
    window.menu.set_flower(catalog.get(flower))
    window.request_scene(flower, seed)
    window.show()
    code = app.exec()
    return RESTART if restart else code


if __name__ == "__main__":
    sys.exit(main())
