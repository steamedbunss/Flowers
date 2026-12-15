"""Flower Garden: start the app.

    python main.py                      the app
    python main.py --flower rose        start on another flower (--seed N for a fixed bouquet)
    python main.py --live --state FILE  live reload (run.py starts it this way): rebuilds the
                                        bouquet when geometry/ changes, and exits with code 3
                                        so run.py restarts it when other code changes
"""
import argparse
import json
import os
import sys

RESTART = 3  # exit code: "the code changed, start me again"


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


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--flower")
    parser.add_argument("--seed", type=int)
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--state", help="file that keeps the flower, mode and window place across restarts")
    args = parser.parse_args()

    # Imports stay in here: the bouquet worker process re-imports this file,
    # and it needs none of the window code.
    from qtpy.QtCore import QTimer
    from qtpy.QtWidgets import QApplication

    from ui.window import START_FLOWER, FlowerWindow

    app = QApplication.instance() or QApplication(sys.argv)
    window = FlowerWindow()
    state = load_state(args.state) if (args.live and args.state) else {}
    window.restore(state)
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
    import catalog
    window.menu.set_flower(catalog.get(flower))
    window.request_scene(flower, seed)
    window.show()
    code = app.exec()
    return RESTART if restart else code


if __name__ == "__main__":
    sys.exit(main())
