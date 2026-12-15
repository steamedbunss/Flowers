"""Builds bouquets away from the window, like the web page's scene worker.

A bouquet takes up to ~1.5 s of NumPy and Python work. It runs in a separate
worker process (started once, kept for later requests), so the animation and
the menu keep running at full speed meanwhile. Results come back to the Qt
thread as a signal. Only the newest request counts: an older result that
arrives late is dropped, as the page does with its request id.
"""
import concurrent.futures as futures
import multiprocessing
import os
import re
import traceback

from qtpy.QtCore import QObject, Signal

from worker_jobs import build, build_frame, soil_picture, warm_up


def describe(error):
    """One line saying what went wrong and where: "SyntaxError in helpers.py line 120: ..."."""
    if isinstance(error, SyntaxError) and error.filename:
        return f"{type(error).__name__} in {os.path.basename(error.filename)} line {error.lineno}: {error.msg}"
    message = "".join(traceback.format_exception_only(type(error), error)).strip().splitlines()[-1]
    remote = str(getattr(error, "__cause__", "") or "")  # the worker's traceback, as text
    places = re.findall(r'File "([^"]+)", line (\d+)', remote)
    if places:
        path, line = places[-1]
        return f"{message} (in {os.path.basename(path)} line {line})"
    return message


class SceneBuilder(QObject):
    ready = Signal(int, object)   # request id, scene data
    failed = Signal(int, str)     # request id, error message
    frame_ready = Signal(object)  # the box (geometry/frames.py build_frame)
    frame_failed = Signal(str)    # error message
    soil_ready = Signal(object, object)   # (soil kind, its picture), or (kind, None) if it failed

    def __init__(self, parent=None):
        super().__init__(parent)
        self.request_id = 0
        self.frame_id = 0
        self.soil_id = 0   # a restart makes pictures still being built not count
        self._pool = None

    def _start_pool(self):
        # Note: the worker process re-imports the main script, so a script that
        # requests scenes must keep its top-level code under `if __name__ == "__main__":`.
        self._pool = futures.ProcessPoolExecutor(max_workers=1, mp_context=multiprocessing.get_context("spawn"))
        self._pool.submit(warm_up)

    def start(self):
        """Start the worker now (else on the first request)."""
        if self._pool is None:
            self._start_pool()

    def _submit(self, job, *args):
        """Hand a job to the worker; raises if even a fresh worker won't take it."""
        self.start()
        try:
            return self._pool.submit(job, *args)
        except Exception:  # the worker died: start a new one and retry once
            self._start_pool()
            return self._pool.submit(job, *args)

    def request(self, flower_type, seed, soil=False):
        """Start building (soil: its soil's picture too); returns the request id that ready/failed will carry."""
        self.request_id += 1
        rid = self.request_id
        try:
            future = self._submit(build, flower_type, seed, soil)
        except Exception as error:
            self.failed.emit(rid, f"{type(error).__name__}: {error}")
            return rid
        future.add_done_callback(lambda f: self._finished(rid, f))
        return rid

    def request_frame(self, soil="loam"):
        """Start building the box, its soil in this kind (quick); only the newest request counts."""
        self.frame_id += 1
        fid = self.frame_id
        try:
            future = self._submit(build_frame, soil)
        except Exception as error:
            self.frame_failed.emit(f"{type(error).__name__}: {error}")
            return
        future.add_done_callback(lambda f: self._frame_finished(fid, f))

    def request_soil(self, kind):
        """Build a soil's picture (when the worker would be idle: one at a time, so a bouquet waits at most one)."""
        sid = self.soil_id
        try:
            future = self._submit(soil_picture, kind)
        except Exception:
            self.soil_ready.emit(kind, None)
            return
        def done(f):
            if sid != self.soil_id:
                return
            try:
                picture = f.result()
            except BaseException:
                picture = None
            self.soil_ready.emit(kind, picture)
        future.add_done_callback(done)

    def _frame_finished(self, fid, future):
        if fid != self.frame_id:
            return
        try:
            data = future.result()
        except BaseException as error:
            if isinstance(error, futures.process.BrokenProcessPool):
                self._pool = None
            self.frame_failed.emit(describe(error))
            return
        self.frame_ready.emit(data)

    def _finished(self, rid, future):
        # Runs on the pool's helper thread: signals carry the result to the Qt thread.
        if rid != self.request_id:
            return
        try:
            data = future.result()
        except BaseException as error:  # includes a cancelled job
            message = describe(error)
            if isinstance(error, futures.process.BrokenProcessPool):
                self._pool = None  # it can't take more work: the next request starts a new one
            self.failed.emit(rid, message)
            return
        self.ready.emit(rid, data)

    def skip(self):
        """A request the window answers itself (a remembered bouquet): a new id, so whatever the worker is still
        building no longer counts."""
        self.request_id += 1
        return self.request_id

    def is_current(self, rid):
        return rid == self.request_id

    def restart(self):
        """Replace the worker with a fresh one (it loads the current code)."""
        self.request_id += 1  # whatever the old worker was doing no longer counts
        self.frame_id += 1
        self.soil_id += 1
        self.shutdown()
        self._start_pool()

    def shutdown(self):
        """Stop the worker at once (it may be in the middle of a bouquet)."""
        if self._pool is None:
            return
        processes = list(getattr(self._pool, "_processes", {}).values())
        self._pool.shutdown(wait=False, cancel_futures=True)
        for process in processes:
            if process.is_alive():
                process.terminate()
        self._pool = None
